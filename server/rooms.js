// Room management logic will go here
class RoomManager {
    constructor() {
        this.rooms = new Map();
    }

    createRoom(roomId) {
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, {
                users: new Map(), // socketId -> user info
                history: [],      // Drawing history
                undoStack: []     // Redo stack
            });
        }
    }

    // Get or create a room instance.
    // We treat rooms as ephemeral: created on first join, destroyed on last leave.
    joinRoom(roomId, socketId, user) {
        if (!roomId || !socketId) return null; // Basic validation check

        if (!this.rooms.has(roomId)) {
            this.createRoom(roomId);
        }
        const room = this.rooms.get(roomId);
        room.users.set(socketId, user);
        return room;
    }

    // Handle user disconnection or leaving
    leaveRoom(roomId, socketId) {
        const room = this.rooms.get(roomId);
        if (room) {
            room.users.delete(socketId);
            // Cleanup: If the room is empty, delete it to free memory
            if (room.users.size === 0) {
                this.rooms.delete(roomId);
            }
        }
    }

    // Retrieve room state safely
    getRoom(roomId) {
        return this.rooms.get(roomId) || null;
    }
}

module.exports = new RoomManager();
