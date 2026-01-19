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
            this.saveRooms();
        }
    }

    // Get or create a room instance.
    joinRoom(roomId, socketId, user) {
        if (!roomId || !socketId) return null;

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
        }
    }

    getRoom(roomId) {
        return this.rooms.get(roomId) || null;
    }

    saveRooms() {
        // Persistence disabled
    }

    loadRooms() {
        // Persistence disabled
    }
}

module.exports = new RoomManager();
