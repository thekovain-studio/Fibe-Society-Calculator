// @vitest-environment jsdom
import axe from "axe-core";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoanApp from "../src/LoanApp";

const copied = vi.fn<(text: string) => Promise<void>>();

/** The reference loan as the app saves it: 3,00,000, 3,750 a month, 2,25,000 owed. */
const savedLoan = {
  savedOn: "2026-11-13",
  form: {
    loanAmt: 300000,
    monthlyPrincipal: 3750,
    outstandingPrincipal: 225000,
    annualRate: 12,
    slot: 2,
    roundingMode: "NEAREST",
    principalAdjustment: 0,
    interestAdjustment: 0,
    asOfDate: "2026-11-13",
    unpaidMonths: [] as string[],
    currentMonthMode: "AUTO",
    paidOverrides: {},
  },
};
/** Closes the app and opens it again with what is, or is said to be, on the phone. */
const reopen = (stored?: string) => {
  cleanup();
  if (stored !== undefined) localStorage.setItem("fibe-loan", stored);
  render(<LoanApp />);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 13, 10) });
  Element.prototype.scrollTo = () => {};
  localStorage.clear();
  localStorage.setItem("fibe-loan", JSON.stringify(savedLoan));
  copied.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copied } });
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  history.replaceState(null, "");
  render(<LoanApp />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const tab = (name: string) => fireEvent.click(within(screen.getByRole("navigation")).getByText(name));
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string, value: string) => {
  const input = field(name);
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
const setDate = (value: string) => fireEvent.change(field("Closing date"), { target: { value } });
const month = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name} \\d{4}(, not paid)?$`) }));
const live = () => screen.getByRole("button", { name: /Amount to close/ }).textContent;
const answer = () => document.querySelector(".answer-amount")?.textContent;
const subtitle = () => document.querySelector(".top-title p")?.textContent;
const title = () => screen.getByRole("heading", { level: 1 }).textContent;

describe("first screen", () => {
  it("shows the closing amount for today", () => {
    expect(answer()).toBe("₹2,52,015");
    expect(subtitle()).toBe("13 Nov 2026");
  });
  it("opens the right place from each figure", () => {
    fireEvent.click(screen.getByRole("button", { name: /unpaid months/i }));
    expect(title()).toBe("Unpaid months");
  });
});

describe("starting without a loan", () => {
  beforeEach(() => {
    localStorage.clear();
    reopen();
  });

  it("shows no amount and nothing to copy", () => {
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
    expect(document.body.textContent).not.toContain("₹");
    expect(screen.queryByRole("button", { name: "Copy statement" })).toBeNull();
    tab("Statement");
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy statement" })).toBeNull();
  });
  it("asks for what is still missing, then shows the amount", () => {
    fireEvent.click(screen.getByRole("button", { name: "Enter the loan" }));
    expect(title()).toBe("Loan details");
    type("Loan amount", "300000");
    type("Monthly principal", "3750");
    expect(live()).toContain("Not ready yet");
    tab("Home");
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Principal still owed"]);
    tab("Loan");
    type("Principal still owed", "225000");
    expect(live()).toContain("₹2,52,015");
  });
  it("saves nothing until something is entered", () => {
    expect(localStorage.getItem("fibe-loan")).toBeNull();
  });
});

describe("keeping the loan on the phone", () => {
  it("brings back the figures and unpaid months after a restart", () => {
    tab("Loan");
    type("Principal still owed", "180000");
    tab("Unpaid");
    month("Oct");
    const before = live();
    reopen();
    tab("Unpaid");
    expect(live()).toBe(before);
    expect(screen.getByRole("button", { name: "Oct 2026, not paid" })).toBeTruthy();
  });
  it("moves a closing date of today on to the new day, and keeps a chosen one", () => {
    vi.setSystemTime(new Date(2026, 10, 20, 10));
    reopen();
    expect(subtitle()).toBe("20 Nov 2026");
    tab("Loan");
    setDate("2026-12-05");
    vi.setSystemTime(new Date(2026, 10, 25, 10));
    reopen();
    expect(subtitle()).toBe("5 Dec 2026");
  });
  it.each([
    ["broken text", "{oops"],
    ["an empty value", "null"],
    ["missing figures", JSON.stringify({ savedOn: "2026-11-13", form: { loanAmt: 5 } })],
    ["a wrong figure", JSON.stringify({ ...savedLoan, form: { ...savedLoan.form, loanAmt: "lots" } })],
  ])("starts empty when it finds %s", (_, stored) => {
    reopen(stored);
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
  });
  it("forgets the loan once it is cleared", () => {
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear this loan" }));
    reopen();
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
  });
});

describe("loan details", () => {
  beforeEach(() => tab("Loan"));

  it("updates the amount as each field changes", () => {
    type("Loan amount", "300000");
    type("Monthly principal", "7500");
    type("Principal still owed", "2,77,500");
    // (1,688 - 1,425 average interest) x 37 instalments = 9,731, on top of 2,77,500
    expect(live()).toContain("₹2,87,231");
    fireEvent.click(screen.getByRole("radio", { name: /Slot 1/ }));
    expect(screen.getByRole("radio", { name: /Slot 1/ }).getAttribute("aria-checked")).toBe("true");
  });
  it("cleans up what is typed", () => {
    type("Loan amount", "₹ 4,50,000.759 abc");
    expect(field("Loan amount").value).toBe("4,50,000.75");
    type("Loan amount", "");
    expect(field("Loan amount").value).toBe("");
    expect(live()).toContain("Not ready yet");
  });
  it("refuses amounts above the limit and rates above 100", () => {
    type("Loan amount", "99999999999");
    expect(field("Loan amount").value).toBe("3,00,000");
    type("Interest rate", "101");
    expect(field("Interest rate").value).toBe("12");
  });
  it("warns when the figures do not fit together", () => {
    type("Principal still owed", "400000");
    expect(screen.getByText("Principal still owed is more than the loan amount")).toBeTruthy();
    expect(live()).toContain("Correct the loan");
  });
  it("moves the closing day with the dial and stops at the ends of the month", () => {
    const dial = screen.getByRole("slider", { name: "Closing day" });
    fireEvent.keyDown(dial, { key: "ArrowRight" });
    expect(field("Closing date").value).toBe("2026-11-14");
    for (let i = 0; i < 40; i++) fireEvent.keyDown(dial, { key: "ArrowRight" });
    expect(field("Closing date").value).toBe("2026-11-30");
    for (let i = 0; i < 40; i++) fireEvent.keyDown(dial, { key: "ArrowLeft" });
    expect(field("Closing date").value).toBe("2026-11-01");
  });
});

describe("unpaid months", () => {
  beforeEach(() => tab("Unpaid"));

  it("adds and removes a month", () => {
    month("Sept?");
    month("Oct");
    month("Nov");
    expect(live()).toContain("₹2,58,794");
    month("Sept?");
    month("Oct");
    month("Nov");
    expect(live()).toContain("₹2,52,015");
  });
  it("does not offer months after the closing date", () => {
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Dec 2026" }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Show 2027" }).disabled).toBe(true);
  });
  it("applies the choice for the closing month", () => {
    month("Nov");
    fireEvent.click(screen.getByRole("radio", { name: /Leave this month out/ }));
    expect(live()).toContain("₹2,52,015");
  });
  it("takes a part payment off one month", () => {
    month("Oct");
    fireEvent.click(screen.getByRole("button", { name: /Oct 2026.*1 month late/ }));
    type("Principal already paid", "1750");
    expect(screen.getAllByText("₹2,000", { exact: false }).length).toBeGreaterThan(0);
    type("Principal already paid", "9999");
    expect(field("Principal already paid").value).toBe("1,750");
  });
  it("says when a chosen month is after the closing date", () => {
    month("Oct");
    setDate("2026-09-10");
    expect(screen.getByText("1 chosen after the closing date, not counted")).toBeTruthy();
  });
  it("clears every month at once", () => {
    month("Sept?");
    month("Oct");
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(live()).toContain("₹2,52,015");
  });
});

describe("statement", () => {
  it("shows and copies the same final amount", async () => {
    tab("Statement");
    expect(document.querySelector(".line-strong .money")?.textContent).toBe("₹2,52,015");
    fireEvent.click(screen.getByRole("button", { name: "Copy statement" }));
    await screen.findByRole("button", { name: "Statement copied" });
    const text = copied.mock.calls[0][0];
    expect(text).toContain("FINAL CLOSURE AMOUNT: ₹2,52,015.00");
    expect(text).toContain("Closing date: 13 Nov 2026");
    expect(text).toContain("No active NR installments");
  });
  it.each(["Home", "Statement"])("cannot be copied from %s while the figures are wrong", (name) => {
    tab("Loan");
    type("Principal still owed", "600000");
    tab(name);
    expect(screen.getByText("Principal still owed is more than the loan amount")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy statement" })).toBeNull();
    expect(document.body.textContent).not.toContain("₹");
    fireEvent.click(screen.getByRole("button", { name: "Correct the loan" }));
    expect(title()).toBe("Loan details");
  });
  it("says so when copying is not possible", async () => {
    copied.mockRejectedValue(new Error("blocked"));
    document.execCommand = () => false;
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Could not copy. Try again")).toBeTruthy();
  });
});

describe("settings", () => {
  const openSettings = () => fireEvent.click(screen.getByRole("button", { name: "Settings" }));

  it("switches to dark and remembers it", () => {
    openSettings();
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("fibe-theme")).toBe("dark");
  });
  it("clears the loan and brings it back with Undo", async () => {
    tab("Loan");
    type("Principal still owed", "100000");
    openSettings();
    fireEvent.click(screen.getByRole("button", { name: "Clear this loan" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(title()).toBe("Loan details"));
    expect(field("Principal still owed").value).toBe("1,00,000");
  });
});

describe("moving around", () => {
  it("goes back to the amount from any tab with the phone's back button", async () => {
    tab("Loan");
    tab("Unpaid");
    tab("Statement");
    act(() => history.back());
    await waitFor(() => expect(title()).toBe("Loan closure"));
  });
  it("survives 200 fast month taps and tab changes", () => {
    tab("Unpaid");
    const monthButton = (i: number) => document.querySelectorAll<HTMLElement>(".month")[i];
    const tabButton = (i: number) => document.querySelectorAll<HTMLElement>(".nav button")[i];
    for (let i = 0; i < 100; i++) fireEvent.click(monthButton(8 + (i % 2)));
    for (let i = 0; i < 100; i++) fireEvent.click(tabButton(1 + (i % 3)));
    tab("Unpaid");
    expect(live()).toContain("₹2,52,015");
  });
});

describe("accessibility rules", () => {
  it.each(["Home", "Loan", "Unpaid", "Statement", "Saved", "Settings"])("%s has no serious problem", async (name) => {
    if (name === "Settings") fireEvent.click(screen.getByRole("button", { name }));
    else tab(name);
    if (name === "Unpaid") month("Nov");
    // Colour contrast needs a real browser and is checked there.
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" ")}`)).toEqual([]);
  });
});
