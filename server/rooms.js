const fs = require('fs');
const path = require('path');
const DATA_FILE = path.join(__dirname, 'rooms.json');

class RoomManager {
    constructor() {
        this.rooms = new Map();
        this.loadRooms();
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
        const data = {};
        this.rooms.forEach((room, id) => {
            // We don't save connected users, only history
            data[id] = {
                history: room.history,
                undoStack: room.undoStack
            };
        });

        try {
            fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        } catch (e) {
            console.error('Failed to save rooms:', e);
        }
    }

    loadRooms() {
        try {
            if (fs.existsSync(DATA_FILE)) {
                const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
                for (const [id, roomData] of Object.entries(data)) {
                    this.rooms.set(id, {
                        users: new Map(),
                        history: roomData.history || [],
                        undoStack: roomData.undoStack || []
                    });
                }
                console.log(`Loaded ${this.rooms.size} rooms from disk.`);
            }
        } catch (e) {
            console.error('Failed to load rooms:', e);
        }
    }
}

module.exports = new RoomManager();
