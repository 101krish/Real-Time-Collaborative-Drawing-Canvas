import { throttle } from "./throttle";

describe("throttle utility", () => {
  jest.useFakeTimers();

  it("limits function call execution frequency", () => {
    const callback = jest.fn();
    const throttled = throttle(callback, 100);

    throttled();
    throttled();
    expect(callback).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(100);
    throttled();
    expect(callback).toHaveBeenCalledTimes(2);
  });
});
