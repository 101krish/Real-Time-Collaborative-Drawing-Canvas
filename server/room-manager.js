/**
 * Websocket chat and draw canvas rooms coordinator.
 */

class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  joinRoom(roomId, socketId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }
    this.rooms.get(roomId).add(socketId);
  }

  leaveRoom(roomId, socketId) {
    if (this.rooms.has(roomId)) {
      this.rooms.get(roomId).delete(socketId);
      if (this.rooms.get(roomId).size === 0) {
        this.rooms.delete(roomId);
      }
    }
  }

  getParticipantsCount(roomId) {
    return this.rooms.get(roomId)?.size || 0;
  }
}

module.exports = RoomManager;
