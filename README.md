# Real-Time Collaborative Drawing Canvas

![Collaborative Canvas Demo](assets/demo.png)

A high-performance, real-time collaborative drawing application that allows multiple users to draw, erase, and interact on a shared digital whiteboard. Built with a focus on **Security (RBAC)**, **Data Integrity (Action-Based State)**, and **User Experience (Zero-Latency Drawing)**.

> **Project Status**: Complete (Production Ready Logic)
> **Time Spent**: 2 Days

---

## 🚀 Key Features

### 🎨 Core Drawing Experience
*   **Real-Time Synchronization**: See others draw instantly as they move their mouse.
*   **Zero-Latency Local Drawing**: Immediate feedback for the user, with background synchronization.
*   **Dynamic Tools**:
    *   **Brush**: Adjustable color and thickness.
    *   **Global Eraser**: Erase unauthorized or mistaken drawings from *anyone* on the canvas.
    *   **Cursors**: See the position and name of every user in the room.

### 🛡️ Role-Based Access Control (RBAC)
Strict security model enforced by the server.
*   **EDIT Role**: Can Draw, Erase, Undo, and Redo.
*   **VIEW_ONLY Role**: Can strictly observe. All tools are disabled.
*   **Dynamic Switching**: Users can toggle between View and Edit modes at runtime. The server validates every switch and rejects actions from Viewers.

### ↩️ Advanced Undo/Redo System
*   **User-Specific Undo**: You only undo *your own* actions. Even if 5 other people drew after you, your Undo will surgically remove your last stroke without disturbing theirs.
*   **Global Eraser Support**: If you erase someone else's drawing and then Undo, their drawing reappears perfectly.
*   **Action-Based State**: The canvas is not just pixels; it's a history of actions. This ensures 100% consistency across all clients.

### ⚡ Performance & Architecture
*   **Single Shared Canvas**: Optimized efficient rendering context for all users.
*   **Hybrid Event Streaming**:
    *   *Stream Events*: For smooth, real-time visual feedback.
    *   *Draw Events*: Finalized, reliable data for the source of truth.
*   **Robust Persistence**: Users maintain their identity (and Undo history) even if they refresh the page.

---

## 📸 Demo

### Real-Time Collaboration
*Collaborate with multiple users effortlessly.*
![Collaborative Drawing](assets/demo.png)

### Dynamic Role Switching
*Switch between Edit and View modes instantly.*
<!-- GIF Placeholder: User uploading GIF shortly -->

---

## 🛠️ Architecture Overview

This project uses a **Server-Authoritative** architecture to ensure consistency and security.

### Tech Stack
*   **Frontend**: Vanilla JavaScript (ES6+), HTML5 Canvas, Socket.io Client.
*   **Backend**: Node.js, Express, Socket.io.
*   **State Management**: In-Memory Action Log (Server), Replay System (Client).

### Data Flow
1.  **User Draws**: Client renders line immediately (0ms latency).
2.  **Stream**: Points are streamed to server -> broadcast to room -> others see "ghost" line.
3.  **Finalize**: User lifts mouse -> Client sends "Action" object (Path, Color, Tool).
4.  **Validate**: Server checks User Role ('EDIT') and permissions.
5.  **Commit**: Server appends Action to Room History.
6.  **Broadcast**: Confirmed Action sent to all clients to "seal" the stroke.

---

## 📦 Setup & Installation

**Prerequisites**: Node.js (v14+), npm.

1.  **Clone the Repository**
    ```bash
    git clone https://github.com/your-username/collaborative-canvas.git
    cd collaborative-canvas
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Start the Server**
    ```bash
    npm start
    ```

4.  **Open in Browser**
    Visit `http://localhost:3000`. Open multiple tabs to test collaboration!

---

## 🧪 Testing Guide

We have included automated test scripts to verify the complex logic (RBAC, Undos, etc.).

*   **Security Test (RBAC)**: Verifies that Viewers cannot draw and the Server blocks unauthorized packets.
    ```bash
    node test_rbac_toggle.js
    ```
*   **Eraser Test**: Verifies that the Eraser affects all users and Undo restores the content.
    ```bash
    node test_global_eraser.js
    ```

### Manual Verification
1.  **Open Multiple Tabs**: Open `http://localhost:3000` in two different browser tabs (or windows).
2.  **Draw & Sync**: Draw in Tab A. Consistently check Tab B to see the drawing appear in real-time.
3.  **Test Global Eraser**:
    *   Draw with **User A** (Black color).
    *   Draw with **User B** (Blue color) on top of A's drawing.
    *   Select **Eraser** in Tab A and erase through both drawings.
    *   Observe that *both* lines are erased in both tabs.
4.  **Test Undo**:
    *   Click **Undo** in Tab A. The erased parts should reappear.
    *   Click **Undo** again in Tab A. User A's original black line should disappear, but User B's blue line should remain.

---

## ⚠️ Known Limitations

*   **Server Memory Persistence**: Drawings are stored in server memory (RAM). Restarting the server (`npm start`) will clear the canvas history.
*   **Mobile Touch Support**: While the canvas works on mobile, pinch-to-zoom and advanced touch gestures are not explicitly optimized.
*   **Redo UI**: The internal architecture supports Redo, but typical usage focuses heavily on Undo. The Redo button is functional but limited to the user's last undone action.

---

## 📝 License

This project is open-source and available under the MIT License.
