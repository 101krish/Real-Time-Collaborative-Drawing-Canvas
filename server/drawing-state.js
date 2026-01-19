// Drawing state logic will go here
// This will handle adding paths to history, undoing, redoing, etc.

class DrawingState {
    constructor() {
        // This could be used if we need more complex state manipulation than just an array
    }

    // Add operation to history
    static addOperation(room, operation) {
        // Assign a unique ID to the operation for delta updates
        if (!operation.id) {
            operation.id = Date.now().toString(36) + Math.random().toString(36).substr(2);
        }
        room.history.push(operation);
        // Clear undo stack on new operation
        room.undoStack = [];
    }

    // Undo last operation for a specific user
    static undo(room, userId) {
        console.log(`[DrawingState] undo requested for userId: ${userId}`);
        // Iterate backwards to find the last operation by this user
        for (let i = room.history.length - 1; i >= 0; i--) {
            const op = room.history[i];
            // Debugging: Check what we are comparing
            // console.log(`Checking op ${op.id} by ${op.userId} vs ${userId}`); 

            if (op.userId === userId) {
                console.log(`[DrawingState] Found match! Removing op ${op.id}`);
                const removedOp = room.history.splice(i, 1)[0];
                room.undoStack.push(removedOp);
                return removedOp;
            }
        }
        console.log(`[DrawingState] No operation found for user ${userId}`);
        return null;
    }

    // Redo last undone operation for a specific user
    static redo(room, userId) {
        // Find the most recent undone operation BY THIS USER
        for (let i = room.undoStack.length - 1; i >= 0; i--) {
            if (room.undoStack[i].userId === userId) {
                const op = room.undoStack.splice(i, 1)[0];
                room.history.push(op);
                return op;
            }
        }
        return null; // Nothing to redo for this user
    }
}

module.exports = DrawingState;
