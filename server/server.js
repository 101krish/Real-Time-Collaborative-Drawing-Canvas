const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const roomsManager = require('./rooms');
const DrawingState = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

// Serve static files from the client directory
app.use(express.static(path.join(__dirname, '../client')));

// Basic route to serve index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Socket.io connection handling
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('join-room', ({ roomId, username }) => {
        socket.join(roomId);
        const room = roomsManager.joinRoom(roomId, socket.id, { username, color: getRandomColor() });

        // Send current state and users to the new user
        socket.emit('load-state', { history: room.history, users: Array.from(room.users.entries()) });

        // Notify others about the updated user list
        // Notify others
        io.to(roomId).emit('update-users', Array.from(room.users.entries()));

        console.log(`${username} joined room ${roomId}`);

        socket.on('update-username', (newName) => {
            const user = room.users.get(socket.id);
            if (user) {
                user.username = newName;
                io.to(roomId).emit('update-users', Array.from(room.users.entries()));
            }
        });

        socket.on('draw', (data) => {
            // "data" contains the finalized path (array of points), color, and tool type.
            // We validate that data exists to prevent server crashes on malformed events.
            if (!data || !data.path) return;

            // Associate the drawing operation with the specific user ID.
            // This is CRITICAL for the "User-Specific Undo" feature.
            const operation = { ...data, userId: socket.id };

            DrawingState.addOperation(room, operation);

            // Broadcast the FULL finalized stroke (including userId and ID) to all OTHER users.
            socket.to(roomId).emit('draw', operation);
        });

        socket.on('drawing-stream', (data) => {
            // This event handles high-frequency updates (mouse movement) for real-time feedback.
            // We do NOT save this to history to prevent memory bloat. It's ephemeral.
            if (!data) return;
            socket.to(roomId).emit('drawing-stream', { ...data, userId: socket.id });
        });

        socket.on('cursor', (pos) => {
            // Broadcast cursor position for "presence" (seeing where others are).
            // We attach the user's color so the cursor matches their identity.
            if (!pos) return;
            socket.to(roomId).emit('cursor', {
                userId: socket.id,
                pos,
                color: room.users.get(socket.id)?.color,
                username: room.users.get(socket.id)?.username
            });
            // DEBUG: Log checks
            // const u = room.users.get(socket.id);
            // console.log(`[DEBUG] Cursor from ${socket.id}, User stored:`, u.username, u);
        });

        socket.on('undo', () => {
            console.log(`[SERVER] Undo request from ${socket.id}`);
            // Advanced Undo: Instead of popping the last global action, we ask the
            // DrawingState manager to find and remove the last action *by this specific user*.
            const undoneOp = DrawingState.undo(room, socket.id);
            if (undoneOp) {
                console.log(`[SERVER] Undoing op: ${undoneOp.id}`);
                // Optimization: Emit ONLY the ID of the operation to remove
                io.to(roomId).emit('undo-op', { id: undoneOp.id });
            } else {
                console.log(`[SERVER] Nothing to undo for ${socket.id}`);
            }
        });

        socket.on('redo', () => {
            console.log(`[SERVER] Redo request from ${socket.id}`);
            // User-Specific Redo
            const redoneOp = DrawingState.redo(room, socket.id);
            if (redoneOp) {
                console.log(`[SERVER] Redoing op: ${redoneOp.id}`);
                // Optimization: Emit ONLY the operation to add back
                io.to(roomId).emit('redo-op', redoneOp);
            }
        });

        socket.on('disconnect', () => {
            roomsManager.leaveRoom(roomId, socket.id);
            io.to(roomId).emit('update-users', Array.from(roomsManager.getRoom(roomId)?.users.entries() || []));
            io.to(roomId).emit('user-left', socket.id); // For cursors
            console.log('User disconnected:', socket.id);
        });
    });
});

function getRandomColor() {
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
        color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
}

server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
