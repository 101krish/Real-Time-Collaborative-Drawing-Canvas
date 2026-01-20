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

    socket.on('join-room', ({ roomId, username, userId, role }) => {
        // Fallback if client doesn't send userId (though it should)
        const persistentId = userId || socket.id;
        socket.persistentId = persistentId; // Store on socket object

        // Leave previous room if any
        if (socket.currentRoomId) {
            roomsManager.leaveRoom(socket.currentRoomId, socket.id); // Manager tracks by socketId for connection status?
            // Actually, Manager probably still needs socketId for connection tracking, 
            // but we might want to map socketId -> persistentId.
            // For simplicity, let's just use persistentId for Drawing History attribution.

            socket.leave(socket.currentRoomId);
            io.to(socket.currentRoomId).emit('update-users', Array.from(roomsManager.getRoom(socket.currentRoomId)?.users.entries() || []));
            io.to(socket.currentRoomId).emit('user-left', persistentId); // Notify using persistent ID? Or socket ID? 
            // Cursors are usually per-socket (if I open 2 tabs, I have 2 cursors).
            // Let's keep cursors per socket, but drawings per persistent ID.
        }

        socket.join(roomId);
        socket.currentRoomId = roomId;

        const effectiveRole = role === 'VIEW_ONLY' ? 'VIEW_ONLY' : 'EDIT';
        const room = roomsManager.joinRoom(roomId, socket.id, { username, color: getRandomColor(), userId: persistentId, role: effectiveRole });

        // Send current state and users
        socket.emit('load-state', { history: room.history, users: Array.from(room.users.entries()) });

        // Notify others
        io.to(roomId).emit('update-users', Array.from(room.users.entries()));

        console.log(`${username} (ID: ${persistentId}) joined room ${roomId}`);

        socket.on('update-username', (newName) => {
            const user = room.users.get(socket.id);
            if (user) {
                user.username = newName;
                io.to(roomId).emit('update-users', Array.from(room.users.entries()));
            }
        });

        socket.on('draw', (data) => {
            const user = room.users.get(socket.id);
            if (!user || user.role !== 'EDIT') {
                console.warn(`[Security] Blocked 'draw' from ${user ? user.role : 'unknown'} user ${socket.id}`);
                return;
            }

            if (!data || !data.path) return;

            // Use persistentId for history
            const operation = { ...data, userId: socket.persistentId };

            DrawingState.addOperation(room, operation);
            roomsManager.saveRooms();

            socket.to(roomId).emit('draw', operation);
        });

        socket.on('drawing-stream', (data) => {
            if (!data) return;
            // distinct visual stream per persistent ID
            socket.to(roomId).emit('drawing-stream', { ...data, userId: socket.persistentId });
        });

        socket.on('cursor', (pos) => {
            if (!pos) return;
            // Cursors: Use persistentId so if I refresh I "repossess" my cursor?
            // Or keep ephemeral? If undo is persistent, cursor identity should probably match.
            socket.to(roomId).emit('cursor', {
                userId: socket.persistentId,
                pos,
                color: room.users.get(socket.id)?.color,
                username: room.users.get(socket.id)?.username
            });
        });

        socket.on('undo', () => {
            const user = room.users.get(socket.id);
            if (!user || user.role !== 'EDIT') return;

            // Undo logic based on persistent ID
            const undoneOp = DrawingState.undo(room, socket.persistentId);
            if (undoneOp) {
                roomsManager.saveRooms();
                io.to(roomId).emit('undo-op', { id: undoneOp.id });
            }
        });

        socket.on('redo', () => {
            const user = room.users.get(socket.id);
            if (!user || user.role !== 'EDIT') return;

            // Redo logic based on persistent ID
            const redoneOp = DrawingState.redo(room, socket.persistentId);
            if (redoneOp) {
                roomsManager.saveRooms();
                io.to(roomId).emit('redo-op', redoneOp);
            }
        });

        socket.on('request-role-change', (newRole) => {
            const validRoles = ['EDIT', 'VIEW_ONLY'];
            if (!validRoles.includes(newRole)) return;

            // Update role in RoomManager
            const success = roomsManager.updateUserRole(roomId, socket.id, newRole);

            if (success) {
                console.log(`[Role] User ${socket.id} (ID: ${socket.persistentId}) changed role to ${newRole}`);

                // Notify the specific user to update their UI
                socket.emit('role-updated', newRole);

                // Notify everyone to update user list (e.g. for icons/badges)
                io.to(roomId).emit('update-users', Array.from(roomsManager.getRoom(roomId)?.users.entries() || []));
            }
        });

        socket.on('disconnect', () => {
            roomsManager.leaveRoom(roomId, socket.id);
            io.to(roomId).emit('update-users', Array.from(roomsManager.getRoom(roomId)?.users.entries() || []));
            // For cursor cleanup, we sent persistentId in 'cursor' event, so we should emit 'user-left' with persistentId?
            // Client stores remoteCursors by data.userId.
            io.to(roomId).emit('user-left', socket.persistentId);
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
