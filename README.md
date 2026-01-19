# Collaborative Canvas

A real-time collaborative drawing application built with Node.js, Express, Socket.io, and HTML5 Canvas.

## Features
- **Multi-User Drawing**: Real-time synchronization of strokes and cursors.
- **User Management**:
    - Real-time online user list.
    - Distinct colors assigned to each user automatically.
    - Ability to set custom usernames.
- **Tools**:
    - **Brush**: Adjustable size and color.
    - **Eraser**: Smart eraser that only removes the user's own drawings.
- **Advanced Undo**: User-specific undo functionality (doesn't undo others' work).

## Setup & Run

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Start Server**:
   ```bash
   npm start
   ```
3. **Open Application**:
   - Navigate to `http://localhost:3000` in your web browser.
   - For testing multiplayer: Open the URL in multiple tabs or private windows.

## Testing with Multiple Users
1. Open `http://localhost:3000` in a browser window (Tab A).
2. Open the same URL in a **Incognito/Private** window or a different browser (Tab B).
    - *Note: Simple new tabs share session data in some setups, but this app relies on Socket.ID which is unique per connection, so standard tabs work fine too.*
3. Draw in Tab A. You will see the drawing appear in Tab B.
4. Change your name in Tab A. Tab B will see the update in the User List.
5. In Tab A, switch to the **Eraser** and try to erase Tab B's drawing. You will see it has no effect (intended behavior).

## Known Limitations / Bugs
- **Persistence**: Drawings are currently stored in server memory. Restarting the server wipes the board.
- **Mobile Support**: Touch events are not explicitly handled, so drawing on mobile devices may not work perfectly.
- **Redo**: While Undo is implemented, Redo functionality is currently a placeholder in the data structure but not exposed in the UI.

## Time Spent
- **Total Development Time**: Approximately 4 hours.
    - Planning & Setup: 30 mins
    - Core Drawing & Socket Logic: 1.5 hours
    - User Management & UI: 1 hour
    - Refactoring (Multi-layer Eraser) & Polish: 1 hour
