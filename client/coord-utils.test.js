import { getCanvasCoordinates } from "./coord-utils";

describe("canvas mouse position calculations", () => {
  test("converts standard coordinates offsets", () => {
    const mockCanvas = { getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 100 }), width: 200, height: 200 };
    const mockEvent = { clientX: 60, clientY: 70 };
    const coords = getCanvasCoordinates(mockEvent, mockCanvas);
    expect(coords.x).toBe(100);
  });
});
