export class HistoryStack {
  constructor() {
    this.undoStack = [];
    this.redoStack = [];
  }

  pushState(state) {
    this.undoStack.push(state);
    this.redoStack = [];
  }

  undo() {
    if (this.undoStack.length > 0) {
      const state = this.undoStack.pop();
      return state;
    }
    return null;
  }
}
