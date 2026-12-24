import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { AccessibilityInfo, BackHandler } from "react-native";
import App from "../src/App";
import { setLang, untranslated } from "../src/i18n";
import { emptyForm } from "../src/loanForm";
import { tourSteps } from "../src/tour";

const steps = tourSteps();
const press = async (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const title = () => screen.getByTestId("tour-title").props.children;
const pass = async (ms: number) => {
  // In small pieces, so that what a step waits for can happen in between.
  for (let gone = 0; gone < ms; gone += 100) await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
};
const start = async () => {
  await cleanup();
  await render(<App />);
  await fireEvent(screen.getByTestId("tour"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
};
const own = { ...emptyForm(), loanAmt: 480000, monthlyPrincipal: 5000, outstandingPrincipal: 100000, memberName: "Asha" };

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 13, 10), doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  await SecureStore.deleteItemAsync("fibe-lock");
  setLang("en");
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("tour", () => {
  it("is offered once to someone new", async () => {
    await start();
    expect(title()).toBe("See how the app works");
    await press("Skip");
    expect(screen.queryByTestId("tour")).toBeNull();
    await cleanup();
    await render(<App />);
    expect(screen.queryByTestId("tour")).toBeNull();
    expect(screen.getByRole("button", { name: "Society server" })).toBeTruthy();
    expect(screen.queryByText("The loan you have open")).toBeNull();
  });

  it("is not pushed on someone who already uses the app", async () => {
    localStorage.setItem("fibe-loan", JSON.stringify({ id: null, savedOn: "2026-11-13", form: own }));
    await cleanup();
    await render(<App />);
    expect(screen.queryByTestId("tour")).toBeNull();
  });

  it("plays to the end by itself and leaves nothing behind", async () => {
    await start();
    await pass(8000);
    expect(title()).toBe("See how the app works");
    await press("Start the tour");
    const shown = new Set<string>();
    for (let i = 0; i < 400 && !shown.has("You are ready"); i++) {
      await pass(300);
      const now = screen.queryByTestId("tour-title");
      if (now) shown.add(now.props.children);
      expect(localStorage.getItem("fibe-loan")).toBeNull();
    }
    expect([...shown]).toEqual(steps.slice(1).map((x) => x.title));
    await press("Start using the app");
    expect(screen.queryByTestId("tour")).toBeNull();
    expect(screen.getByRole("button", { name: "Society server" })).toBeTruthy();
    expect(screen.queryByText("The loan you have open")).toBeNull();
    expect(localStorage.getItem("fibe-loan")).toBeNull();
  });

  it("steps forward and back, pauses, and ends with the phone's back button", async () => {
    const listen = jest.spyOn(BackHandler, "addEventListener");
    await start();
    await press("Start the tour");
    await pass(1500);
    expect(title()).toBe("Enter the loan");
    await press("Pause the tour");
    await pass(20000);
    expect(title()).toBe("Enter the loan");
    await press("Next step");
    await pass(1500);
    expect(title()).toBe("The answer follows you");
    await press("Previous step");
    await pass(1500);
    expect(title()).toBe("Enter the loan");
    // The newest listener is asked first.
    await act(async () => void expect((listen.mock.calls.at(-1)![1] as () => boolean)()).toBe(true));
    expect(screen.queryByTestId("tour")).toBeNull();
  });

  it("never moves on by itself for someone who asked for less movement", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await start();
    await pass(100);
    await press("Start the tour");
    await pass(20000);
    expect(title()).toBe("Enter the loan");
    expect(screen.queryByRole("button", { name: "Pause the tour" })).toBeNull();
  });

  it("can be seen again, and gives the person's own loan back", async () => {
    localStorage.setItem("fibe-loan", JSON.stringify({ id: null, savedOn: "2026-11-13", form: own }));
    const before = JSON.parse(localStorage.getItem("fibe-loan")!).form;
    await cleanup();
    await render(<App />);
    await press("Settings");
    await press("Show the tour");
    await fireEvent(screen.getByTestId("tour"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
    await press("Start the tour");
    await pass(6000);
    expect(JSON.parse(localStorage.getItem("fibe-loan")!).form).toEqual(before);
    await press("Skip");
    await pass(600);
    expect(screen.getByText(/Asha/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("fibe-loan")!).form).toEqual(before);
  });

  it("is all in Hindi when chosen on the first step", async () => {
    untranslated.clear();
    await start();
    await fireEvent.press(screen.getByRole("radio", { name: "हिन्दी" }));
    await press("परिचय शुरू करें");
    for (let i = 1; i < steps.length - 1; i++) {
      await pass(1500);
      await press("अगला चरण");
    }
    await pass(1500);
    expect(title()).toBe("अब आप तैयार हैं");
    expect([...untranslated]).toEqual([]);
  });
});
