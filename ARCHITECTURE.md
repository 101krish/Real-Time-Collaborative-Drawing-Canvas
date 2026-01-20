# Architecture Documentation

## 1. Data Flow Diagram

The following diagram illustrates how drawing events flow from a user's interaction to the canvas and across the network to other clients.

```mermaid
sequenceDiagram
    participant User
    participant ClientCanvas as Client (Canvas.js)
    participant ClientSocket as Client (WebSocket.js)
    participant Server
    participant Others as Other Clients

    Note over User, ClientCanvas: High-Frequency Event
    User->>ClientCanvas: Mouse Move (Drawing)
    ClientCanvas->>ClientCanvas: Draw Line Locally (Zero Latency)
    ClientCanvas->>ClientSocket: Emit 'drawing-stream'
    ClientSocket->>Server: 'drawing-stream' {x, y, color, tool}
    Server->>Others: Broadcast 'drawing-stream'
    Others->>Others: Draw Line (Real-time Feedback)

    Note over User, ClientCanvas: Finalized Stroke
    User->>ClientCanvas: Mouse Up (Stroke Complete)
    ClientCanvas->>ClientSocket: Emit 'draw'
    ClientSocket->>Server: 'draw' {path, color, tool}
    Server->>Server: Save to Room History
    Server->>Others: Broadcast 'draw' (Confirmation)
```

## 2. WebSocket Protocol

We use Socket.io for real-time communication. The protocol defines the following messages:

### Client -> Server
| Event | Data Structure | Description |
|-------|----------------|-------------|
| `join-room` | `{ roomId: string, username: string }` | Initiates entry into a drawing room. |
| `drawing-stream` | `{ x, y, color, width, tool }` | Real-time coordinates of the current stroke segment. |
| `draw` | `{ path: [{x, y}], color, width, tool }` | The complete, finalized path of a stroke. |
| `cursor` | `{ x, y }` | Current mouse position for cursor tracking. |
| `undo` | `null` | Request to undo the user's last action. |
| `update-username` | `string` | Request to change the user's display name. |

### Server -> Client
| Event | Data Structure | Description |
|-------|----------------|-------------|
| `load-state` | `{ history: [], users: [] }` | Sent on join to synchronize the client with current room state. |
| `update-users` | `[{ id, username, color }]` | Broadcast when users join, leave, or change names. |
| `drawing-stream` | `{ x, y, color, width, tool, userId }` | Relayed movement for real-time rendering. |
| `draw` | `{ path, color, width, tool, userId }` | Relayed final stroke for permanent rendering. |
| `history-update` | `[ ...operations ]` | Sent after undo/redo to refresh the entire canvas state. |

## 3. Undo/Redo Architecture (Optimized)

We implemented a **Robust, Delta-Based, User-Specific** system.

### Key Components:

1.  **Persistent Identity (The "Refresh Fix")**:
    *   **Problem**: `socket.id` changes on page refresh, breaking the link to previous drawings.
    *   **Solution**: Client generates a `UUID` stored in `localStorage`. This ID is sent on connection (`join-room`). The Server uses this `userId` to tag all operations.
    *   **Result**: Users can refresh the page and still Undo their previous session's work.

2.  **Client-Side ID Generation (The "Latency Fix")**:
    *   **Old Way**: Server generated IDs -> Client waited for round-trip -> Laggy Undo.
    *   **New Way**: Client generates unique ID (`Date.now() + Random`) *immediately* upon stroke completion.
    *   **Result**: Client adds to local history instantly. Undo is zero-latency because the client already knows the ID.

3.  **Delta Updates (The "Bandwidth Fix")**:
    *   **Old Way**: Undo -> Server sends entire history array (Heavy).
    *   **New Way**: Undo -> Server sends `undo-op { id: "abc" }` (Tiny).
    *   **Logic**:
        *   Client listens for `undo-op`.
        *   Finds operation by ID in local history.
        *   Removes it and redraws locally.

4.  **Race Condition Handling (The "First Stroke Fix")**:
    *   **Problem**: `load-state` from server arrives *after* user has already drawn a line, overwriting local work.
    *   **Solution**: On `load-state`, Client merges Server History + Local Unique Operations.
    *   **Result**: Zero data loss during startup.

### Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant Client
    participant Server
    
    User->>Client: Draws Stroke
    Client->>Client: Generate ID "op-123"
    Client->>Client: Add to Reference History
    Client->>Server: Emit 'draw' { id: "op-123", ... }
    Server->>Server: Store op tagged with Persistent UserID
    
    User->>Client: Clicks Undo
    Client->>Server: Emit 'undo'
    Server->>Server: Find last op by Persistent UserID
    Server->>Client: Emit 'undo-op' { id: "op-123" }
    Client->>Client: Remove "op-123" & Redraw
```

## 4. Performance & Architecture Decisions

-   **Single Shared Canvas**: We use a single HTML `canvas` element for all users.
    -   *Why?* This enables **Global Erasing**. When a user uses the eraser tool (`destination-out`), it must erase drawings from *all* users, mimicking a real whiteboard. A multi-layer approach would prevent this natural interaction.
    -   *Undo Support*: Despite sharing a canvas, we maintain **User-Specific Undo** by replaying the history log. If User A erases User B's drawing, and then User A undoes that action, the system replays the history without the eraser op, effectively "restoring" User B's drawing.

-   **Hybrid Event Streaming**:
    -   *Why?* Sending a finalized path (`draw`) ensures data integrity but feels laggy. Sending only stream points (`drawing-stream`) is fast but risky if packets drop. We use *both*: streaming for UX, and finalized paths for the source of truth.

## 5. Conflict Resolution

-   **Strategy**: **Temporal Ordering (Server-Authority)**.
-   **Visuals**: Drawings utilize standard canvas compositing. Newer strokes appear on top of older ones.
-   **History**: The server accepts `draw` events as they arrive. The order of arrival determines the "stacking order" for history replay. This effectively implements a "Last Arrived Wins" strategy for rendering order.

## 6. Role-Based Access Control (RBAC)

We enforce a strict security model to differentiate between Editors and Viewers.

*   **Roles**:
    *   `EDIT`: Can draw, erase, undo, and redo. Default role.
    *   `VIEW_ONLY`: Can only observe. All tools are disabled.
*   **Enforcement**:
    *   **Client-Side**: UI elements (tools, inputs) are disabled/hidden. Input listeners in `Canvas.js` block interactions.
    *   **Server-Side (Critical)**: The server validates `role` context on every state-mutating event (`draw`, `undo`, `redo`). Unauthorized requests are silently rejected or logged as security warnings.
*   **Dynamic Toggling**:
    *   User can request a role change (View <-> Edit).
    *   Server validates and approves the change, updating the session context and notifying the client to unlock/lock the UI.
