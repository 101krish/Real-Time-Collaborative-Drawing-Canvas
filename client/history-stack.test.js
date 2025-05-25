import { HistoryStack } from "./history-stack";

describe("undo redo actions history manager", () => {
  test("state stacking operations", () => {
    const stack = new HistoryStack();
    stack.pushState("state1");
    expect(stack.undoStack.length).toBe(1);
  });
});
