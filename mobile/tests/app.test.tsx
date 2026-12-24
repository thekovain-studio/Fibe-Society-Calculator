import { cleanup, fireEvent, render, screen, waitFor, act } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { readdirSync, readFileSync } from "node:fs";
import { AppState, BackHandler } from "react-native";
import App from "../src/App";
import { HINDI } from "../src/hindi";
import { setLang, untranslated } from "../src/i18n";
import { emptyForm, type LoanForm } from "../src/loanForm";
import { checkPin, mustUnlock, setPin } from "../src/lock";
import { clearShared, pickBackup, shareBackup, shareStatement } from "../src/share";
import { setFeel } from "../src/ui/feel";

const loan = (changes: Partial<LoanForm> = {}): LoanForm => ({
  ...emptyForm(),
  loanAmt: 300000,
  monthlyPrincipal: 3750,
  outstandingPrincipal: 225000,
  asOfDate: "2026-11-13",
  ...changes,
});
/** As if the time the app stays unlocked has passed. */
const lockAgain = () => SecureStore.deleteItemAsync("fibe-opened");
const draft = (form: LoanForm) =>
  localStorage.setItem("fibe-loan", JSON.stringify({ id: null, savedOn: "2026-11-13", form }));
/** Opens the app on Home. */
const open = async () => {
  await cleanup();
  await render(<App />);
};
/** Opens the app and goes to the loan closure, unless the PIN is asked first. */
const start = async () => {
  await open();
  const loanTab = screen.queryByRole("tab", { name: /^(Loan|लोन)$/ });
  if (loanTab) await fireEvent.press(loanTab);
};

const press = async (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const tab = async (name: string) => fireEvent.press(screen.getByRole("tab", { name }));
const type = async (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  await fireEvent(input, "focus");
  await fireEvent.changeText(input, value);
  await fireEvent(input, "blur");
};
const text = (id: string) => {
  const flat = (x: unknown): string =>
    typeof x === "string" ? x : Array.isArray(x) ? x.map(flat).join("") : x && typeof x === "object" ? flat((x as { children: unknown }).children) : "";
  return flat(screen.getByTestId(id));
};
const answer = () => text("answer");
const live = () => text("live");
const names = () => screen.queryAllByTestId("saved-name").map((x) => x.props.children);
const digits = async (pin: string) => {
  for (const d of pin) await press(d);
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 13, 10), doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  localStorage.setItem("fibe-tour", "seen");
  localStorage.setItem("fibe-news", "999");
  await SecureStore.deleteItemAsync("fibe-lock");
  await lockAgain();
  setLang("en");
  jest.clearAllMocks();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("loan", () => {
  it("shows nothing until the loan is entered, then the amount", async () => {
    await start();
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
    expect(screen.queryByTestId("answer")).toBeNull();
    await press("Enter the loan");
    await type("Loan amount", "3,00,000");
    await type("Monthly principal", "3750");
    expect(live()).toContain("Not ready yet");
    await type("Principal still owed", "225000");
    expect(live()).toContain("₹2,52,015");
    await tab("Answer");
    expect(answer()).toBe("₹2,52,015");
  });
  it("cleans up what is typed and refuses impossible figures", async () => {
    draft(loan());
    await start();
    await tab("Details");
    await type("Loan amount", "₹ 4,50,000.759 abc");
    expect(screen.getByLabelText("Loan amount").props.value).toBe("4,50,000.75");
    await type("Interest rate", "101");
    expect(screen.getByLabelText("Interest rate").props.value).toBe("12");
    await type("Principal still owed", "600000");
    expect(screen.getByText("Principal still owed is more than the loan amount")).toBeTruthy();
    for (const name of ["Answer", "Charts", "Statement"]) {
      await tab(name);
      expect(screen.getByText("Correct the loan first")).toBeTruthy();
      expect(screen.queryByText(/₹/)).toBeNull();
    }
  });
  it("picks a closing date from the calendar and the dial", async () => {
    draft(loan());
    await start();
    await tab("Details");
    await press("Closing date, 13 Nov 2026");
    await press("Next month");
    await press("5 Dec 2026");
    expect(screen.getByRole("button", { name: "Closing date, 5 Dec 2026" })).toBeTruthy();
    const dial = screen.getByLabelText("Closing day");
    await fireEvent(dial, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(screen.getByRole("button", { name: "Closing date, 4 Dec 2026" })).toBeTruthy();
  });
  it("counts unpaid months, part payments and the closing month choice", async () => {
    draft(loan());
    await start();
    await tab("Unpaid");
    for (const m of ["Sep 2026", "Oct 2026", "Nov 2026"]) await press(m);
    expect(live()).toContain("₹2,58,794");
    expect(screen.getByText("Penalty for each month")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dec 2026" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("radio", { name: /Leave this month out/ }));
    expect(live()).not.toContain("₹2,58,794");
    await press(/1 month late/);
    await type("Principal already paid", "9999");
    expect(screen.getByLabelText("Principal already paid").props.value).toBe("");
    await press("Clear all");
    expect(live()).toContain("₹2,52,015");
  });
});

describe("charts", () => {
  it("explains the amount step by step", async () => {
    draft(loan({ unpaidMonths: ["2026-10"], rdBalance: 30000, shareBalance: 20000 }));
    await start();
    expect(screen.getByRole("button", { name: /^Principal: ₹2,25,000.00, 8/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Penalty: ₹46.88, < 0.1%/ })).toBeTruthy();
    await press("See the working");
    for (const x of ["Principal still owed", "Interest for closing early", "Used from RD", "Member pays"])
      expect(screen.getAllByText(x).length).toBeGreaterThan(0);
  });
  it("shows another month when a chart is moved", async () => {
    draft(loan());
    await start();
    await tab("Charts");
    expect(screen.getByText("Principal owed after month 20")).toBeTruthy();
    const chart = screen.getByLabelText("How the loan goes down");
    for (let i = 0; i < 100; i++) await fireEvent(chart, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    expect(screen.getByText("Principal owed after month 80")).toBeTruthy();
  });
  it.each([
    ["one instalment left", { outstandingPrincipal: 3750 }],
    ["a loan just started", { outstandingPrincipal: 300000 }],
    ["no interest", { annualRate: 0 }],
    ["everything taken off", { principalAdjustment: 1e8, interestAdjustment: 1e8 }],
    ["one single instalment", { loanAmt: 5000, monthlyPrincipal: 5000, outstandingPrincipal: 5000 }],
    ["360 instalments", { loanAmt: 3600000, monthlyPrincipal: 10000, outstandingPrincipal: 3000000 }],
  ])("draws with %s", async (_, changes) => {
    draft(loan(changes));
    await start();
    expect(answer()).toMatch(/^₹/);
    await tab("Charts");
    expect(screen.getByText("How the amount is worked out")).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|Infinity/);
  });
});

describe("saved loans", () => {
  it("saves, finds, updates, deletes and brings back", async () => {
    draft(loan({ memberName: "Asha Patil", loanNo: "L-1" }));
    await start();
    await press("Save");
    await press("New loan");
    await tab("Details");
    await type("Member name", "Ravi Kumar");
    await press("Saved loans");
    await press("Save this loan");
    expect(names()).toEqual(["Ravi Kumar", "Asha Patil"]);
    await fireEvent.changeText(screen.getByLabelText("Search saved loans"), "l-1");
    expect(names()).toEqual(["Asha Patil"]);
    await fireEvent.press(screen.getByTestId("saved-row"));
    expect(answer()).toBe("₹2,52,015");
    await start();
    await press("Saved loans");
    await press("Delete Ravi Kumar");
    expect(names()).toEqual(["Asha Patil"]);
    await press("Undo");
    expect(names()).toHaveLength(2);
  });
  it("moves a closing date of today on to the new day", async () => {
    draft(loan());
    jest.setSystemTime(new Date(2026, 10, 20, 10));
    await start();
    expect(text("subtitle")).toBe("20 Nov 2026");
  });
  it("starts empty when what is stored is broken", async () => {
    localStorage.setItem("fibe-loan", "{oops");
    localStorage.setItem("fibe-loans", '[null,{"id":"x"}]');
    await start();
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
  });
  it("says so when the phone is full", async () => {
    draft(loan());
    await start();
    jest.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    await press("Save");
    expect(screen.getByText(/Could not save/)).toBeTruthy();
  });
});

describe("statement", () => {
  it("copies and shares the same amount", async () => {
    draft(loan({ memberName: "Asha Patil" }));
    await start();
    await tab("Statement");
    await press("Copy statement");
    await screen.findByText("Statement copied");
    const copied = jest.mocked(Clipboard.setStringAsync).mock.calls[0][0];
    expect(copied).toContain("SOCIETY DESK");
    expect(copied).toContain("Member Name: Asha Patil");
    expect(copied).toContain("FINAL CLOSURE AMOUNT: ₹2,52,015.00");
    await press("Share PDF");
    await waitFor(() => expect(shareStatement).toHaveBeenCalledTimes(1));
    const [html, name] = jest.mocked(shareStatement).mock.calls[0];
    expect(html).toContain("₹2,52,015.00");
    expect(name).toBe("loan-closure-2026-11-13.pdf");
  });
  it("says so when the PDF fails", async () => {
    draft(loan());
    jest.mocked(shareStatement).mockRejectedValueOnce(new Error("no"));
    await start();
    await press("Share PDF");
    expect(await screen.findByText("Could not make the PDF. Try again")).toBeTruthy();
  });
});

describe("PIN lock", () => {
  it("sets a PIN, asks for it, and turns it off", async () => {
    draft(loan());
    await start();
    await press("Settings");
    await press("Set a PIN");
    await digits("1234");
    await screen.findByText("Enter it again");
    await digits("9999");
    await screen.findByText(/two PINs are different/);
    await digits("1234");
    await screen.findByText("Enter it again");
    await digits("1234");
    await screen.findByText("Turn off the PIN");
    expect(SecureStore.getItem("fibe-lock")).not.toContain("1234\"");
    expect(screen.getByText("PIN or fingerprint asked again: After 1 day")).toBeTruthy();

    // Opening the app again on the same day needs no PIN.
    await start();
    expect(answer()).toBe("₹2,52,015");
    await lockAgain();
    await start();
    expect(screen.queryByTestId("answer")).toBeNull();
    await digits("0000");
    await screen.findByText("Wrong PIN. Try again");
    await digits("1234");
    await screen.findByRole("tab", { name: "Loan" });
    await tab("Loan");
    expect(answer()).toBe("₹2,52,015");
    await press("Settings");
    await press("Turn off the PIN");
    await digits("1234");
    await screen.findByText("Set a PIN");
    expect(SecureStore.getItem("fibe-lock")).toBeNull();
  });
  it("makes you wait after five wrong tries, even with the right PIN", async () => {
    await setPin("1234");
    for (let i = 0; i < 4; i++) expect(await checkPin("0000")).toEqual({ ok: false, waitSeconds: 0 });
    expect(await checkPin("0000")).toEqual({ ok: false, waitSeconds: 30 });
    expect(await checkPin("1234")).toEqual({ ok: false, waitSeconds: 30 });
    jest.setSystemTime(Date.now() + 31_000);
    expect(await checkPin("1234")).toEqual({ ok: true });
  });
  it("locks a day after the last PIN, not before, also when the app was closed", async () => {
    draft(loan());
    const listen = jest.spyOn(AppState, "addEventListener");
    await start();
    await setPin("1234");
    const change = listen.mock.calls.filter(([name]) => name === "change").map(([, f]) => f);
    const goTo = (state: "background" | "active") => act(async () => change.forEach((f) => f(state)));
    await goTo("background");
    jest.setSystemTime(Date.now() + 23 * 3_600_000);
    await goTo("active");
    expect(answer()).toBeTruthy();
    await goTo("background");
    jest.setSystemTime(Date.now() + 61 * 60_000);
    await goTo("active");
    expect(screen.getByText("Enter your PIN")).toBeTruthy();
    await start();
    expect(screen.getByText("Enter your PIN")).toBeTruthy();
    // The right PIN starts a new day.
    await digits("1234");
    await screen.findByRole("tab", { name: "Loan" });
    await tab("Loan");
    expect(answer()).toBeTruthy();
    await start();
    expect(answer()).toBeTruthy();
  });
  it("follows the time it is given, and is not fooled by a clock turned back", async () => {
    expect(mustUnlock(0)).toBe(false);
    await setPin("1234");
    expect([mustUnlock(0), mustUnlock(0, 30_000), mustUnlock(0, 61_000)]).toEqual([true, false, true]);
    jest.setSystemTime(Date.now() + 61 * 60_000);
    expect([mustUnlock(60), mustUnlock(180), mustUnlock()]).toEqual([true, false, false]);
    jest.setSystemTime(Date.now() - 2 * 3_600_000);
    expect(mustUnlock()).toBe(true);
  });
  it("erases every loan when the PIN is forgotten", async () => {
    await setPin("1234");
    await lockAgain();
    draft(loan());
    await start();
    await press("Forgot the PIN?");
    await press("Erase all loans");
    await screen.findByRole("button", { name: "Society server" });
    expect(screen.queryByText("The loan you have open")).toBeNull();
    // Once when the app opened, once with the loans.
    expect(clearShared).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("fibe-loan")).toBeNull();
    expect(SecureStore.getItem("fibe-lock")).toBeNull();
  });
});

describe("feedback you can feel", () => {
  it("answers buttons, choices, charts, success and mistakes", async () => {
    draft(loan());
    await start();
    jest.clearAllMocks();
    await press("Save");
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith("success");
    await tab("Charts");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    const chart = screen.getByLabelText("How the loan goes down");
    const move = (actionName: string) => fireEvent(chart, "accessibilityAction", { nativeEvent: { actionName } });
    await move("increment");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 70; i++) await move("increment");
    // Silent once the end is reached.
    expect(jest.mocked(Haptics.selectionAsync).mock.calls.length).toBe(1 + 60 - 15);
    await setPin("1234");
    await lockAgain();
    await start();
    await digits("0000");
    await screen.findByText("Wrong PIN. Try again");
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith("error");
  });
  it("stays quiet when turned off, also after a restart", async () => {
    await start();
    await press("Settings");
    await fireEvent.press(screen.getByRole("radio", { name: "Off" }));
    jest.clearAllMocks();
    await press("Back");
    await tab("Details");
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(localStorage.getItem("fibe-feel")).toBe("off");
    setFeel(true);
  });
  it("leaves no plain button without it", () => {
    for (const dir of ["src", "src/ui", "src/screens", "src/charts", "src/calc"])
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx") && f !== "controls.tsx"))
        expect([file, /<(Pressable|Touchable)/.test(readFileSync(`${dir}/${file}`, "utf8"))]).toEqual([file, false]);
  });
});

describe("all saved loans", () => {
  const saved = (id: string, changes: Partial<LoanForm>) => ({ id, savedOn: "2026-11-13", form: loan(changes) });
  const keep = (...list: unknown[]) => localStorage.setItem("fibe-loans", JSON.stringify(list));

  it("adds them up, once there are two that can be closed", async () => {
    keep(saved("a", { memberName: "Asha" }));
    await start();
    await press("Saved loans");
    expect(screen.queryByText("All saved loans")).toBeNull();
    keep(saved("a", { memberName: "Asha" }), saved("b", { memberName: "Ravi", outstandingPrincipal: 30000 }), saved("c", { loanAmt: 0 }));
    await start();
    await press("Saved loans");
    expect(screen.getByText("To close 2 loans")).toBeTruthy();
  });

  it("makes a backup that brings back what was lost and leaves the rest alone", async () => {
    keep(saved("a", { memberName: "Asha" }), saved("b", { memberName: "Ravi" }));
    await start();
    await press("Saved loans");
    await press("Make a backup");
    const file = jest.mocked(shareBackup).mock.calls[0][0];
    keep(saved("a", { memberName: "Asha changed" }));
    jest.mocked(pickBackup).mockResolvedValue(file);
    await start();
    await press("Saved loans");
    await press("Restore");
    expect(names()).toEqual(["Asha changed", "Ravi"]);
    expect(screen.getByText("Loans added: 1")).toBeTruthy();
    await press("Undo");
    expect(names()).toEqual(["Asha changed"]);
  });

  it("refuses other files and changes nothing", async () => {
    keep(saved("a", { memberName: "Asha" }));
    const before = localStorage.getItem("fibe-loans");
    await start();
    await press("Saved loans");
    for (const file of ["", "holiday photo", "{}", '{"kind":"society-loan-backup","version":1,"savedOn":"","loans":[{"id":"x"}]}']) {
      jest.mocked(pickBackup).mockResolvedValue(file);
      await press("Restore");
      expect(screen.getByText("This file is not a backup from this app, or it is damaged")).toBeTruthy();
    }
    expect(localStorage.getItem("fibe-loans")).toBe(before);
  });
});

describe("moving around", () => {
  it("uses the phone's back button to go home, then to leave", async () => {
    const listen = jest.spyOn(BackHandler, "addEventListener");
    await start();
    const back = async () => {
      let used: boolean | null | undefined;
      const handler = listen.mock.calls[listen.mock.calls.length - 1][1];
      await act(async () => {
        used = (handler as () => boolean | null | undefined)();
      });
      return used;
    };
    await tab("Details");
    await press("Settings");
    expect(await back()).toBe(true);
    expect(text("title")).toBe("Loan details");
    expect(await back()).toBe(true);
    expect(text("title")).toBe("Loan closure");
    expect(await back()).toBe(true);
    expect(text("title")).toBe("Society Desk");
    expect(await back()).toBe(false);
  });
  it("hides the old screen while the new one slides in, then removes it", async () => {
    await start();
    await tab("Details");
    expect(screen.getAllByTestId("title")).toHaveLength(1);
    expect(screen.getAllByTestId("title", { includeHiddenElements: true })).toHaveLength(2);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(screen.getAllByTestId("title", { includeHiddenElements: true })).toHaveLength(1);
    expect(text("title")).toBe("Loan details");
  });
  it("shows the privacy policy and goes back to Settings", async () => {
    await start();
    await press("Settings");
    await press("Privacy policy");
    expect(text("title")).toBe("Privacy policy");
    expect(screen.getByText(/Everything you enter stays on your phone/)).toBeTruthy();
    await press("Back");
    expect(text("title")).toBe("Settings");
  });
  it("remembers the dark look", async () => {
    await start();
    await press("Settings");
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
    expect(localStorage.getItem("fibe-theme")).toBe("dark");
  });
});

describe("Hindi", () => {
  it("has every text on every screen", async () => {
    setLang("hi");
    untranslated.clear();
    for (const form of [
      emptyForm(),
      loan({ outstandingPrincipal: 400000, monthlyPrincipal: 500000 }),
      loan({ unpaidMonths: ["2026-10", "2026-07", "2026-11"], rdBalance: 5000, principalAdjustment: 100 }),
    ]) {
      draft(form);
      await start();
      for (const name of ["विवरण", "बकाया", "चार्ट", "स्टेटमेंट"]) await tab(name);
      await press("सेव किए गए लोन");
      await press("पीछे");
      await press("सेटिंग्स");
    }
    expect([...untranslated]).toEqual([]);
  });
  it("has every text written in the code", () => {
    const used = ["src", "src/ui", "src/screens", "src/charts", "src/calc"].flatMap((dir) =>
      readdirSync(dir)
        .filter((f) => /\.tsx?$/.test(f))
        .flatMap((f) => [...readFileSync(`${dir}/${f}`, "utf8").matchAll(/\bt\(\s*"([^"]+)"/g)].map((m) => m[1]))
    );
    expect(used.length).toBeGreaterThan(100);
    expect(used.filter((x) => !(x in HINDI))).toEqual([]);
  });
});
