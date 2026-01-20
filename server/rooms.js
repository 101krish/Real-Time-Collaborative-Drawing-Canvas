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

        // If this room was scheduled for deletion, cancel it because someone joined!
        if (room.cleanupTimeout) {
            console.log(`[RoomManager] User joined empty room ${roomId}. Cancelling cleanup.`);
            clearTimeout(room.cleanupTimeout);
            room.cleanupTimeout = null;
        }

        // storage user with role
        // user object expected to have { username, color, userId, role }
        room.users.set(socketId, { ...user, role: user.role || 'EDIT' });
        return room;
    }

    // Handle user disconnection or leaving
    leaveRoom(roomId, socketId) {
        const room = this.rooms.get(roomId);
        if (room) {
            room.users.delete(socketId);

            // Auto-cleanup: If room is empty, delete it after a delay
            if (room.users.size === 0) {
                // Clear any existing timeout (if user rejoined and left again quickly)
                if (room.cleanupTimeout) {
                    clearTimeout(room.cleanupTimeout);
                }

                console.log(`[RoomManager] Room ${roomId} is empty. Scheduling cleanup in 5s...`);
                room.cleanupTimeout = setTimeout(() => {
                    if (room.users.size === 0) {
                        console.log(`[RoomManager] Deleting empty room ${roomId} and clearing history.`);
                        this.rooms.delete(roomId);
                    } else {
                        console.log(`[RoomManager] Room ${roomId} became active again. Cleanup cancelled.`);
                    }
                }, 5000); // 5 seconds grace period
            }
        }
    }

    updateUserRole(roomId, socketId, newRole) {
        const room = this.rooms.get(roomId);
        if (room) {
            const user = room.users.get(socketId);
            if (user) {
                user.role = newRole;
                return true;
            }
        }
        return false;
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
