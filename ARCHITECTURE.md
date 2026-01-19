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

## 3. Undo/Redo Strategy

We implemented a **User-Specific Undo** system rather than a simple global rollback.

- **Storage**: The server maintains a linear history of all operations (`Room.history`). Each operation is tagged with the `userId` of the creator.
- **Logic**: When User A triggers `undo`:
    1. The server iterates backwards through the history.
    2. It finds the *most recent* operation where `op.userId === User A`.
    3. It removes that specific operation from the array.
    4. **Consistency**: The server then emits `history-update` with the *entire* new history. Clients clear their canvas and replay the history to ensure the state is visually correct (e.g., in case User A's stroke was underneath User B's stroke).

## 4. Performance Decisions

- **Multi-Layer Architecture**: We use a separate HTML `canvas` element for each user.
    - *Why?* This greatly simplifies the **Eraser** logic. Implementing "Erase only my drawings" on a single shared canvas would require complex pixel manipulation or masking. With layers, we simply use `globalCompositeOperation = 'destination-out'` on the specific user's layer context.
- **Hybrid Event Streaming**:
    - *Why?* Sending a finalized path (`draw`) ensures data integrity but feels laggy. Sending only stream points (`drawing-stream`) is fast but risky if packets drop. We use *both*: streaming for UX, and finalized paths for the source of truth.
- **Throttling**: Cursor updates are naturally limited by the browser's event loop, preventing network flooding.

## 5. Conflict Resolution

In a drawing application, "conflict" typically means two users drawing over the same pixels.

- **Strategy**: **Layer Composition (Visual Merging)** and **Server-Authority (Temporal Ordering)**.
- **Visuals**: Since each user has a dedicated transparent canvas layer, simultaneous strokes render independently without "z-fighting" or flickering.
- **History**: The server accepts `draw` events as they arrive. The order of arrival determines the "stacking order" for history replay. This effectively implements a "Last Arrived Wins" strategy for rendering order, which is intuitive for a whiteboard.
