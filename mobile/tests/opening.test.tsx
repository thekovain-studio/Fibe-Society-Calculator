import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

const { Opening } = jest.requireActual<typeof import("../src/ui/Opening")>("../src/ui/Opening");

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
beforeEach(() => void jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("the opening", () => {
  it("shows the logo, waits until the app is drawn, and leaves once by itself", async () => {
    const done = jest.fn();
    const view = await render(<Opening ready={false} onDone={done} />);
    expect(screen.getByLabelText("Fibe Loan Management")).toBeTruthy();
    await wait(5000);
    expect(done).not.toHaveBeenCalled();
    await view.rerender(<Opening ready onDone={done} />);
    await wait(1000);
    expect(done).not.toHaveBeenCalled();
    await wait(1500);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("can be skipped with a tap", async () => {
    const done = jest.fn();
    await render(<Opening ready onDone={done} />);
    await fireEvent(screen.getByLabelText("Fibe Loan Management"), "responderRelease");
    await wait(3000);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("is short for someone who asked for less movement", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const done = jest.fn();
    await render(<Opening ready onDone={done} />);
    await wait(900);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
