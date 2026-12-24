import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import App from "../src/App";
import { CALCS } from "../src/calc";
import { isShown, readTyped, work, type Calc } from "../src/calc/kit";
import * as maths from "../src/calc/maths";
import { reportSections, reportText } from "../src/calc/report";
import { readRules, usualRules, writeRules } from "../src/calc/rules";
import { evaluate } from "../src/closing";
import { HINDI } from "../src/hindi";
import { setLang, untranslated } from "../src/i18n";
import { emptyForm, type LoanForm } from "../src/loanForm";
import { shareStatement } from "../src/share";
import { statementHtml } from "../src/statementHtml";

const rules = usualRules();
const run = (id: string, typed: Record<string, unknown>, r = rules) => work(CALCS.find((c) => c.id === id)!, typed, r);
const value = (id: string, typed: Record<string, unknown>) => run(id, typed).result?.value;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 10, 13, 10), doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  localStorage.setItem("fibe-tour", "seen");
  localStorage.setItem("fibe-news", "999");
  setLang("en");
  untranslated.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

/** Filled in, so that every calculator has an answer. The figures were checked against the main loan system. */
const FILLED: Record<string, Record<string, unknown>> = {
  emi: { amount: 300000, months: 60 },
  penalty: { unpaid: 5000, due: 2026 * 12 + 7 },
  eligibility: { amount: 200000, owed: 100000, rd: 10000, share: 20000 },
  againstRd: { rd: 100000, locked: 20000, wanted: 90000 },
  consolidation: { owed: 100000, oldInterest: 2500, amount: 200000, months: 60, rd: 10000, share: 20000 },
  reagreement: { owed: 200000, carried: 5000, nrInterest: 1000, penalty: 250, months: 48 },
  rd: { amount: 1000, opening: 10000 },
  savings: { opening: 10000 },
  dividend: { rate: 10, balance: 12000 },
  insurance: { premium: 100000, members: 300 },
  saakh: { share: 50000, rd: 100000, years: 6 },
};

describe("the calculations", () => {
  it("gives the right answer for one example each, worked out by hand", () => {
    // 1% a month on a falling balance: 3,00,000 x 1% x 61 / 2 = 91,500, and 2 months x 3,000 for the slot.
    expect(value("emi", FILLED.emi)).toBe(5000 + 1625);
    // 3 months x 1.25% of 5,000.
    expect(value("penalty", FILLED.penalty)).toBe(187.5);
    // 5% of 3,00,000 is 15,000: 5,000 of RD is missing, shares are enough.
    expect(value("eligibility", FILLED.eligibility)).toBe(195000);
    // The smallest of 90,000 - 20,000, 80,000 - 1,000 and 4,80,000.
    expect(value("againstRd", FILLED.againstRd)).toBe(70000);
    expect(value("consolidation", FILLED.consolidation)).toBe(200000 - 2500 - 5000);
    // (2,00,000 x 1% x 49 / 2 + 5,000) / 48 = 1,125.
    expect(value("reagreement", FILLED.reagreement)).toBe(4166.67 + 1125);
    // 1,000 x 7% x 78 / 12 = 455 by the exact sum; the printed chart rounds every month to a rupee.
    expect(value("rd", FILLED.rd)).toBe(700 + [70, 64, 58, 53, 47, 41, 35, 29, 23, 18, 12, 6].reduce((a, b) => a + b));
    // 227 days from 1 April to 13 November.
    expect(value("savings", FILLED.savings)).toBe(Math.round(((10000 * 227 * 4) / 36500) * 100) / 100);
    expect(value("dividend", FILLED.dividend)).toBe(1200);
    expect(value("insurance", FILLED.insurance)).toBe(334);
    // 3 + 2 + 1.5 + 0.9 + 0.8 + 0.7
    expect(value("saakh", FILLED.saakh)).toBe("8.9 / 10");
  });

  it("the instalments always pay the loan back exactly", () => {
    for (const [amount, months] of [[300000, 60], [100000, 7], [999.99, 600], [1, 3]]) {
      const sized = maths.emi({ amount, rate: 12, months, appliedOn: "2026-11-13" }, rules);
      const rows = maths.schedule(amount, months, sized, "2026-11-13");
      expect(maths.round2(rows.reduce((a, r) => a + r.principal, 0))).toBe(amount);
      expect(rows[rows.length - 1].left).toBe(0);
    }
  });

  it("knows the payout slots, also at the end of the month", () => {
    const slot = (date: string) => Object.values(maths.slotFor(date, rules.slot));
    expect(slot("2026-11-05")).toEqual([1, 1, 1]);
    expect(slot("2026-11-06")).toEqual([2, 2, 2]);
    expect(slot("2026-11-24")).toEqual([2, 2, 2]);
    expect(slot("2026-11-25")).toEqual([1, 1, 2]);
  });

  it("charges the late fee only for cash after the grace day", () => {
    const fee = (on: string, source = "CASH") => value("penalty", { unpaid: 5000, due: 2026 * 12 + 10, on, source });
    expect([fee("2026-11-15"), fee("2026-11-16"), fee("2026-11-16", "SALARY"), fee("2026-12-01")]).toEqual([0, 12.5, 0, 62.5]);
  });

  it("asks for what is missing and refuses what cannot be right", () => {
    expect(run("emi", { amount: 1000 }).missing).toEqual(["Instalments"]);
    expect(run("dividend", { rate: 10, how: "EACH" }).missing).toEqual(["Balance at the end of each month"]);
    for (const [id, typed] of [
      ["emi", { ...FILLED.emi, paidOutOn: "2026-11-01" }],
      ["penalty", { ...FILLED.penalty, due: 2027 * 12 }],
      ["savings", { ...FILLED.savings, to: "2026-01-01" }],
      ["savings", { ...FILLED.savings, from: "2025-11-13", to: "2026-11-13" }],
      ["savings", { ...FILLED.savings, movements: [{ date: "2020-01-01", type: "IN", amount: 5 }] }],
      ["insurance", { ...FILLED.insurance, joined: "YES", joinedOn: "2027-04-01" }],
      ["rd", { ...FILLED.rd, changes: [{ date: "2026-06-01", type: "OUT", amount: 10001 }] }],
      ["consolidation", { ...FILLED.consolidation, rdBelow: 5 }],
    ] as const) {
      const { problem, result } = run(id, typed);
      expect([id, !!problem, !!result]).toEqual([id, true, false]);
    }
    expect(run("savings", { ...FILLED.savings, from: "2025-11-14", to: "2026-11-13" }).result).toBeTruthy();
  });

  it("warns where the society's system counts a year of extra interest", () => {
    const changes = (a: string, b: string) => [
      { date: `2026-06-${a}`, type: "LOAN", amount: 5000 },
      { date: `2026-06-${b}`, type: "OUT", amount: 2000 },
    ];
    const notes = (list: unknown) => run("rd", { ...FILLED.rd, changes: list }).result!.notes.join();
    expect(notes(changes("05", "20"))).toContain("check this by hand");
    expect(notes(changes("20", "05"))).not.toContain("check this by hand");
  });

  it("the parts of each chart add up to the whole", () => {
    const split = (id: string) => {
      const chart = run(id, FILLED[id]).result!.charts.find((x) => x.kind === "split");
      return chart?.kind === "split" ? maths.round2(chart.parts.reduce((a, p) => a + p.value, 0)) : 0;
    };
    expect(split("consolidation")).toBe(200000);
    const emi = run("emi", FILLED.emi).result!;
    expect(split("emi")).toBe(emi.groups[1].lines[2].value);
  });
});

describe("every calculator", () => {
  const loan: LoanForm = {
    ...emptyForm(), loanAmt: 300000, monthlyPrincipal: 3750, outstandingPrincipal: 225000, asOfDate: "2026-11-13",
    unpaidMonths: ["2026-09"], rdBalance: 40000, shareBalance: 30000,
  };
  const texts = (calc: Calc) =>
    calc.sections.flatMap((s) => [
      s.title, s.note,
      ...s.fields.flatMap((f) => [
        f.label, f.help,
        ...("options" in f ? f.options.map((o) => o.label) : []),
        ...("add" in f ? [f.add] : []),
        ...("suffix" in f ? [f.suffix] : []),
      ]),
    ]).concat(calc.title, calc.about, calc.group);

  it("has Hindi for every text, in every situation", () => {
    setLang("hi");
    const odd: Record<string, Array<Record<string, unknown>>> = {
      emi: [{ amount: 9000000, months: 500, rate: 0, appliedOn: "2026-11-02" }],
      penalty: [{ on: "2026-08-20" }, { on: "2026-08-02" }, { on: "2026-09-02" }],
      eligibility: [{ amount: 2000000 }, { rd: 900000, share: 900000 }],
      againstRd: [{ wanted: 10 }],
      consolidation: [{ rd: 0, rdBelow: 500 }, { amount: 10 }],
      rd: [{ changes: [{ date: "2026-06-01", type: "LOAN", amount: 10 }, { date: "2026-06-02", type: "OUT", amount: 10 }],
        paid: Array.from({ length: 12 }, (_, i) => ({ state: i ? "NOT" : "LATE", paidOn: "2026-06-01" })) }],
      savings: [{ movements: [{ date: "2026-06-01", type: "OUT", amount: 99999 }] }],
      dividend: [{ held: 3 }, { how: "EACH", balances: [5, ...Array(11).fill(0)] }],
      insurance: [{ rd: 100, joined: "YES", joinedOn: "2026-10-01" }],
      saakh: [{ repaid: 0, suspense: 5, penaltyLoans: 4, activeLoans: 5 }, { years: 20, share: 900000, guarantorFor: 1 }, { repaid: 50, years: 0, penaltyLoans: 2 }],
    };
    for (const calc of CALCS)
      for (const more of [{}, ...(odd[calc.id] ?? [])]) {
        const done = work(calc, { ...FILLED[calc.id], ...more }, rules);
        expect([calc.id, more, !!done.result]).toEqual([calc.id, more, true]);
        reportText(calc, done);
      }
    expect(work(CALCS.find((c) => c.id === "eligibility")!, { ...FILLED.eligibility }, { ...rules, eligibility: { ...rules.eligibility, shortfall: "BLOCK" } }).result!.value).toBe("नहीं");
    expect([...untranslated]).toEqual([]);
    expect(CALCS.flatMap(texts).filter((x) => x && !(x in HINDI))).toEqual([]);
  });

  it("takes over the loan being closed", () => {
    const result = evaluate(loan);
    expect(result.ready).toBe(true);
    for (const calc of CALCS.filter((c) => c.fromLoan)) {
      const taken = calc.fromLoan!(loan, result);
      const values = calc.start(rules, {});
      for (const [key, x] of Object.entries(taken)) expect([calc.id, key, typeof x, x !== undefined && !Number.isNaN(x)]).toEqual([calc.id, key, typeof values[key], true]);
    }
    const old = CALCS.find((c) => c.id === "consolidation")!.fromLoan!(loan, result);
    expect(maths.round2(Number(old.owed) + Number(old.oldInterest))).toBeCloseTo(result.calc.finalClosureAmount, 0);
  });

  it("makes a PDF with the long table in it", () => {
    const calc = CALCS[0];
    const html = statementHtml("Loan EMI", reportSections(calc, run("emi", FILLED.emi)), "Footer");
    expect(html.match(/<tr>/g)!.length).toBeGreaterThan(60);
    expect(html).toContain("₹3,00,000");
    expect(reportText(calc, run("emi", FILLED.emi))).not.toContain("60. ");
  });

  it("forgets stored figures that no longer fit, and keeps the rest", () => {
    const keep = (id: string, typed: unknown) => localStorage.setItem("fibe-calcs", JSON.stringify({ savedOn: "2026-11-01", typed: { [id]: typed } }));
    keep("emi", { amount: "5", months: 12, type: "XXX", appliedOn: "2026-11-01", paidOutOn: "soon" });
    expect(readTyped(CALCS, rules)).toEqual({ emi: { months: 12, appliedOn: "2026-11-13" } });
    keep("rd", { paid: [], changes: [{ date: "x" }], amount: -5 });
    expect(readTyped(CALCS, rules)).toEqual({});
    localStorage.setItem("fibe-calcs", "broken");
    expect(readTyped(CALCS, rules)).toEqual({});
    localStorage.setItem("fibe-rules", '{"loans":{"RLN":{"rate":10,"maxAmount":"x"}},"rounding":"ODD","slot":null}');
    expect(readRules()).toEqual({ ...rules, loans: { ...rules.loans, RLN: { ...rules.loans.RLN, rate: 10 } } });
  });
  it("shows a field only when it is needed", () => {
    const field = CALCS.find((c) => c.id === "insurance")!.sections[1].fields.find((f) => f.key === "joinedOn")!;
    expect([isShown(field, { joined: "YES" }), isShown(field, { joined: "NO" })]).toEqual([true, false]);
  });
});

describe("on the phone", () => {
  const start = async () => {
    await cleanup();
    await render(<App />);
  };
  const press = async (name: string | RegExp) => fireEvent.press(screen.getAllByRole("button", { name })[0]);
  const choose = async (name: string) => fireEvent.press(screen.getByRole("radio", { name }));
  const type = async (label: string, to: string) => {
    const input = screen.getByLabelText(label);
    await fireEvent(input, "focus");
    await fireEvent.changeText(input, to);
    await fireEvent(input, "blur");
  };
  const settle = () => act(async () => jest.advanceTimersByTime(1000));
  const flat = (x: unknown): string =>
    typeof x === "string" ? x : Array.isArray(x) ? x.map(flat).join("") : x && typeof x === "object" ? flat((x as { children: unknown }).children) : "";
  const answer = () => flat(screen.getByTestId("calc-answer"));
  const open = async (name: RegExp) => {
    await fireEvent.press(screen.getByRole("tab", { name: "Calculate" }));
    await settle();
    await press(name);
    await settle();
  };

  it("works out an EMI, keeps it, shares it and clears it", async () => {
    await start();
    await open(/^Loan EMI/);
    expect(screen.queryByTestId("calc-answer")).toBeNull();
    await type("Loan amount", "300000");
    await type("Instalments", "60.5");
    expect(screen.getByLabelText("Instalments").props.value).toBe("60");
    expect(answer()).toBe("₹6,625");
    expect(flat(screen.getByTestId("calc-live"))).toContain("₹6,625");
    await press(/^Show 48 more/);
    expect(screen.getByText(/^60\. /)).toBeTruthy();
    await press("Copy");
    expect(jest.mocked(Clipboard.setStringAsync).mock.calls[0][0]).toContain("Monthly EMI: ₹6,625.00");
    await press("Share PDF");
    await waitFor(() => expect(shareStatement).toHaveBeenCalledTimes(1));
    expect(jest.mocked(shareStatement).mock.calls[0][1]).toBe("loan-emi-2026-11-13.pdf");
    await start();
    await open(/^Loan EMI/);
    expect(answer()).toBe("₹6,625");
    await press("Clear this calculator");
    expect(screen.queryByTestId("calc-answer")).toBeNull();
    await press("Undo");
    expect(answer()).toBe("₹6,625");
  });

  it("uses a changed society rate everywhere, also for a new closing loan", async () => {
    await start();
    await open(/^Loan EMI/);
    await type("Loan amount", "120000");
    await type("Instalments", "12");
    await press("Society rates");
    await settle();
    await type("Interest rate", "0");
    await press("Back");
    await settle();
    expect(answer()).toBe("₹10,000");
    await choose("Emergency");
    expect(answer()).not.toBe("₹10,000");
    await choose("Regular");
    await press("Back");
    await settle();
    await press(/^See or change/);
    await settle();
    await type("Interest rate", "10");
    await press("Back");
    await settle();
    await fireEvent.press(screen.getByRole("tab", { name: "Loan" }));
    await settle();
    await fireEvent.press(screen.getByRole("tab", { name: "Details" }));
    await settle();
    expect(screen.getByLabelText("Interest rate").props.value).toBe("10");
    await fireEvent.press(screen.getByRole("tab", { name: "Calculate" }));
    await settle();
    await press(/^See or change/);
    await settle();
    await press("Go back to the usual rates");
    expect(readRules()).toEqual(rules);
    await press("Undo");
    expect(readRules().loans.RLN.rate).toBe(10);
  });

  it("marks RD months late or not paid", async () => {
    await start();
    await open(/^RD interest/);
    await type("Paid every month", "1000");
    expect(answer()).toBe("₹456");
    await press("Apr 2026, On time");
    // Full interest: a late month still earns as if on time.
    expect(answer()).toBe("₹456");
    await choose("No");
    expect(answer()).toBe("₹450");
    await press("Apr 2026, Late");
    expect(answer()).toBe("₹386");
    await press("Add a change");
    await press("Remove number 1");
    await press("Financial year, Earlier");
    expect(screen.getByLabelText("Apr 2025, Not paid")).toBeTruthy();
  });

  it("opens every calculator filled in, in Hindi, and forgets them with the PIN", async () => {
    setLang("hi");
    localStorage.setItem("fibe-calcs", JSON.stringify({ savedOn: "2026-11-13", typed: FILLED }));
    await start();
    for (const calc of CALCS) {
      await fireEvent.press(screen.getByRole("tab", { name: "हिसाब" }));
      await settle();
      await press(new RegExp(`^${HINDI[calc.title]}, `));
      await settle();
      expect(answer()).toBeTruthy();
      await press("पीछे");
      await settle();
    }
    expect([...untranslated]).toEqual([]);
  });
});

it("writes only rates that differ from the usual ones", () => {
  writeRules(usualRules());
  expect(localStorage.getItem("fibe-rules")).toBeNull();
});
