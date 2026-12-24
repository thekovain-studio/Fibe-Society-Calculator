import { act, render } from "@testing-library/react-native";
import { Animated } from "react-native";
import { Dots, REST_MS, wakeDots } from "../src/ui/Dots";

it("the dots move ten times a second, rest when nobody touches the app, and go on after a touch", async () => {
  jest.useFakeTimers();
  const moves = jest.spyOn(Animated, "timing");
  const during = async (ms: number) => {
    moves.mockClear();
    await act(async () => void jest.advanceTimersByTime(ms));
    return moves.mock.calls.map(([, to]) => to.toValue as number);
  };
  const view = await render(<Dots />);
  const first = await during(1000);
  expect(first).toHaveLength(10);
  await during(REST_MS);
  const before = first[9] + (REST_MS - 1000) / 26_000;
  expect(await during(60_000)).toHaveLength(0);

  wakeDots();
  const again = await during(1000);
  expect(again).toHaveLength(10);
  expect(again[0]).toBeCloseTo(before + 0.1 / 26, 1);

  await view.unmount();
  expect(await during(1000)).toHaveLength(0);
  expect(wakeDots).not.toThrow();
  moves.mockRestore();
  jest.useRealTimers();
});
