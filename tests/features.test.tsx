// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { HINDI } from "../src/hindi";
import { setLang, untranslated } from "../src/i18n";
import { emptyForm, type LoanForm } from "../src/loanForm";
import { checkPin, setPin } from "../src/lock";
import { buildPdf } from "../src/pdf";
import { evaluate } from "../src/closing";
import { statementFileName, statementSections, statementText } from "../src/statement";

// Nothing in the app is hidden from screen readers but still drawn, and skipping that check is much faster.
configure({ defaultHidden: true });

const loan = (changes: Partial<LoanForm> = {}): LoanForm => ({
  ...emptyForm(),
  loanAmt: 300000,
  monthlyPrincipal: 3750,
  outstandingPrincipal: 225000,
  asOfDate: "2026-11-13",
  ...changes,
});
const draft = (form: LoanForm, id: string | null = null) =>
  localStorage.setItem("fibe-loan", JSON.stringify({ id, savedOn: "2026-11-13", form }));
const start = () => {
  cleanup();
  history.replaceState(null, "");
  render(<App />);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 13, 10) });
  Element.prototype.scrollTo = () => {};
  localStorage.clear();
  setLang("en");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const tab = (i: number) =>
  fireEvent.click(within(screen.getByRole("navigation")).getAllByRole("button")[i]);
const type = (name: string, value: string) => {
  const input = screen.getByLabelText(name);
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
const answer = () => document.querySelector(".answer-amount")?.textContent;
const rows = () => [...document.querySelectorAll(".saved-row .row-text")].map((x) => x.firstChild?.textContent);
const press = (pin: string) => {
  for (const digit of pin) click(digit);
};

describe("saved loans", () => {
  it("saves, updates, opens, finds and deletes loans", () => {
    draft(loan({ memberName: "Asha Patil", loanNo: "L-1" }));
    start();
    click("Save");
    expect(document.querySelector<HTMLButtonElement>(".quick button:nth-child(3)")?.disabled).toBe(true);

    click("New loan");
    tab(1);
    type("Loan amount", "500000");
    type("Monthly principal", "5000");
    type("Principal still owed", "100000");
    type("Member name", "Ravi Kumar");
    tab(4);
    click("Save this loan");
    expect(rows()).toEqual(["Ravi Kumar", "Asha Patil"]);

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "l-1" } });
    expect(rows()).toEqual(["Asha Patil"]);
    click(/^Asha Patil/);
    expect(answer()).toBe("₹2,52,015");

    tab(1);
    type("Principal still owed", "180000");
    tab(4);
    click("Update this loan");
    expect(rows()).toHaveLength(2);

    start();
    tab(4);
    expect(rows()).toEqual(["Asha Patil", "Ravi Kumar"]);
    click("Delete Ravi Kumar");
    expect(rows()).toEqual(["Asha Patil"]);
    click("Undo");
    expect(rows()).toHaveLength(2);
  });
  it("offers Undo when opening a loan would lose changes", () => {
    localStorage.setItem("fibe-loans", JSON.stringify([{ id: "a", savedOn: "2026-11-13", form: loan() }]));
    draft(loan({ outstandingPrincipal: 100000, memberName: "Not saved" }));
    start();
    const before = answer();
    click(/^Loan without a name/);
    expect(answer()).toBe("₹2,52,015");
    click("Undo");
    expect(answer()).toBe(before);
  });
  it("skips broken entries and says so when the phone is full", () => {
    localStorage.setItem("fibe-loans", JSON.stringify([null, { id: "x" }, { id: "a", savedOn: "2026-11-13", form: loan() }]));
    draft(loan({ memberName: "New" }));
    start();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    click("Save");
    expect(screen.getByText(/Could not save/)).toBeTruthy();
    expect(rows()).toEqual(["Loan without a name"]);
  });
  it("still opens a loan stored before these fields existed", () => {
    const old: Partial<LoanForm> = loan();
    for (const key of ["memberName", "memberNo", "loanNo", "rdBalance", "rdLocked", "shareBalance"] as const) delete old[key];
    draft(old as LoanForm);
    start();
    expect(answer()).toBe("₹2,52,015");
  });
});

describe("PIN lock", () => {
  it("sets a PIN, asks for it, and turns it off", async () => {
    draft(loan());
    start();
    click("Settings");
    click("Set a PIN");
    press("1234");
    await screen.findByText("Enter it again");
    press("9999");
    await screen.findByText(/two PINs are different/);
    press("1234");
    await screen.findByText("Enter it again");
    press("1234");
    await screen.findByRole("button", { name: "Turn off the PIN" });
    expect(localStorage.getItem("fibe-lock")).not.toContain("1234");

    start();
    expect(document.body.textContent).not.toContain("₹");
    press("0000");
    await screen.findByText("Wrong PIN. Try again");
    press("1234");
    await waitFor(() => expect(answer()).toBe("₹2,52,015"));

    click("Settings");
    click("Turn off the PIN");
    press("1234");
    await screen.findByRole("button", { name: "Set a PIN" });
    expect(localStorage.getItem("fibe-lock")).toBeNull();
  });
  it("makes you wait after five wrong tries, even with the right PIN", async () => {
    await setPin("1234");
    for (let i = 0; i < 4; i++) expect(await checkPin("0000")).toEqual({ ok: false, waitSeconds: 0 });
    expect(await checkPin("0000")).toEqual({ ok: false, waitSeconds: 30 });
    expect(await checkPin("1234")).toEqual({ ok: false, waitSeconds: 30 });
    vi.setSystemTime(Date.now() + 31_000);
    expect(await checkPin("1234")).toEqual({ ok: true });
  });
  it("locks again after a minute in the background", async () => {
    await setPin("1234");
    draft(loan());
    start();
    press("1234");
    await waitFor(() => expect(answer()).toBeTruthy());
    const show = (state: string) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
      fireEvent(document, new Event("visibilitychange"));
    };
    show("hidden");
    vi.setSystemTime(Date.now() + 30_000);
    show("visible");
    expect(answer()).toBeTruthy();
    show("hidden");
    vi.setSystemTime(Date.now() + 61_000);
    show("visible");
    expect(screen.getByText("Enter your PIN")).toBeTruthy();
  });
  it("erases every loan when the PIN is forgotten", async () => {
    await setPin("1234");
    draft(loan());
    localStorage.setItem("fibe-loans", JSON.stringify([{ id: "a", savedOn: "2026-11-13", form: loan() }]));
    start();
    click("Forgot the PIN?");
    click("Erase all loans");
    expect(screen.getByText("No loan entered yet")).toBeTruthy();
    for (const key of ["fibe-loan", "fibe-loans", "fibe-lock"]) expect(localStorage.getItem(key)).toBeNull();
  });
});

describe("statement", () => {
  const form = loan({ memberName: "Asha Patil", memberNo: "M 7/2", rdBalance: 30000, shareBalance: 20000, unpaidMonths: ["2026-10"] });

  it("says whose loan it is and what the member pays", () => {
    const text = statementText(form, evaluate(form));
    expect(text).toContain("Member Name: Asha Patil");
    expect(text).not.toContain("Loan No:");
    expect(text).toContain("From RD: ₹29,000.00");
    const { finalClosureAmount } = evaluate(form).calc;
    const pays = statementSections(form, evaluate(form)).at(-1)!.rows.at(-1)!;
    expect(Number(pays.value.replace(/[₹,]/g, ""))).toBe(finalClosureAmount - 48000);
  });
  it("gives the file a safe name", () => {
    expect(statementFileName(form)).toBe("loan-closure-M-7-2-2026-11-13.pdf");
    expect(statementFileName(loan({ loanNo: "../../x" }))).toBe("loan-closure-x-2026-11-13.pdf");
    expect(statementFileName(loan())).toBe("loan-closure-2026-11-13.pdf");
  });
  it("writes a PDF whose index points at every object", () => {
    const page = { jpeg: new Uint8Array([255, 216, 1, 2, 255, 217]), width: 10, height: 20 };
    const text = Buffer.from(buildPdf([page, page])).toString("latin1");
    const start = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(8);
    offsets.forEach((at, i) => expect(text.slice(at).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});

describe("Hindi", () => {
  it("has every text on every screen", () => {
    setLang("hi");
    untranslated.clear();
    const forms = [
      emptyForm(),
      loan({ outstandingPrincipal: 400000, monthlyPrincipal: 500000 }),
      loan({ unpaidMonths: ["2026-11", "2026-10", "2026-07"], rdBalance: 5000, principalAdjustment: 100 }),
    ];
    for (const form of forms) {
      draft(form);
      start();
      for (const i of [1, 2, 3, 4]) tab(i);
      click("सेटिंग्स");
      statementSections(form, evaluate(form));
    }
    expect([...untranslated]).toEqual([]);
    expect(document.documentElement.lang).toBe("hi");
  });
  it("has every text written in the code", () => {
    const files = ["src", "src/ui", "src/screens"].flatMap((dir) =>
      readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.includes("Dashboard")).map((f) => readFileSync(`${dir}/${f}`, "utf8"))
    );
    const used = files.flatMap((code) => [...code.matchAll(/\bt\(\s*"([^"]+)"/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(100);
    expect(used.filter((x) => !(x in HINDI))).toEqual([]);
  });
  it("keeps the blanks to fill in", () => {
    const blanks = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort();
    for (const [english, hindi] of Object.entries(HINDI)) expect(blanks(hindi), english).toEqual(blanks(english));
  });
  it("switches from Settings and stays after a restart", () => {
    draft(loan());
    start();
    click("Settings");
    fireEvent.click(screen.getByRole("radio", { name: "हिन्दी" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("सेटिंग्स");
    expect(localStorage.getItem("fibe-lang")).toBe("hi");
  });
});
