import * as fc from "fast-check";
import * as oldClosing from "../../src/closing";
import * as oldEngine from "../../src/loanEngine";
import { closeLater, evaluate } from "../src/closing";
import { amountSteps, balanceUse, overview, realInterest, shareMarks, splitAmount } from "../src/explain";
import { HINDI } from "../src/hindi";
import { longDate } from "../src/i18n";
import { money, monthIndex, monthKeyFromIndex, round2, type CurrentMonthMode, type RoundingMode } from "../src/loanEngine";
import { privacyPolicy } from "../src/policy";
import { backupText, emptyForm, readBackup, type LoanForm } from "../src/loanForm";
import { dotBands, glow } from "../src/ui/Dots";
import { statementFileName, statementSections } from "../src/statement";
import { statementHtml } from "../src/statementHtml";
import { spreadMonths } from "../src/charts/LoanCharts";

export const loan = (changes: Partial<LoanForm> = {}): LoanForm => ({
  ...emptyForm(),
  loanAmt: 300000,
  monthlyPrincipal: 3750,
  outstandingPrincipal: 225000,
  asOfDate: "2026-11-13",
  ...changes,
});

/** Any loan that could be typed in, sensible or not. */
const anyLoan = fc
  .record({
    n: fc.integer({ min: 1, max: 360 }),
    monthly: fc.integer({ min: 1, max: 3_000_000 }).map((x) => x / 100),
    paid: fc.nat(360),
    rate: fc.integer({ min: 0, max: 3600 }).map((x) => x / 100),
    slot: fc.constantFrom<1 | 2>(1, 2),
    rounding: fc.constantFrom<RoundingMode>("NEAREST", "FLOOR", "CEIL"),
    mode: fc.constantFrom<CurrentMonthMode>("AUTO", "TIER_0", "TIER_1", "EXCLUDE"),
    late: fc.uniqueArray(fc.nat(18), { maxLength: 8 }),
    day: fc.integer({ min: 1, max: 28 }),
    offP: fc.constantFrom(0, 0, 500, 1e7),
    offI: fc.constantFrom(0, 0, 250.5, 1e7),
    rd: fc.nat(300000),
    share: fc.nat(100000),
  })
  .map((x) =>
    loan({
      loanAmt: round2(x.n * x.monthly),
      monthlyPrincipal: x.monthly,
      outstandingPrincipal: round2((x.n - (x.paid % x.n)) * x.monthly),
      annualRate: x.rate,
      slot: x.slot,
      roundingMode: x.rounding,
      currentMonthMode: x.mode,
      unpaidMonths: x.late.map((m) => monthKeyFromIndex(monthIndex("2026-11-01") - m)),
      asOfDate: `2026-11-${String(x.day).padStart(2, "0")}`,
      principalAdjustment: x.offP,
      interestAdjustment: x.offI,
      rdBalance: x.rd,
      shareBalance: x.share,
    })
  );

describe("same answers as the current app", () => {
  it("for 5,000 different loans, to the paisa", () => {
    fc.assert(
      fc.property(anyLoan, (form) => {
        const { source, penaltyRemoved, ...now } = evaluate(form);
        expect([source, penaltyRemoved]).toEqual(["phone", 0]);
        const before = oldClosing.evaluate(form);
        if (JSON.stringify(now) !== JSON.stringify(before)) expect(now).toEqual(before);
      }),
      { numRuns: 5000 }
    );
  });
  it("without the penalty: never more, everything else unchanged, and the parts still add up", () => {
    fc.assert(
      fc.property(anyLoan, (form) => {
        const [with_, without] = [evaluate(form), evaluate({ ...form, noPenalty: true })];
        const sum = splitAmount(without.calc).reduce((n, x) => n + x.value, 0);
        const drop = with_.calc.finalClosureAmount - without.calc.finalClosureAmount;
        expect(without.penaltyRemoved).toBe(with_.calc.totalPenalty);
        // Rounding to the rupee, twice, can move it by less than two rupees.
        return drop >= 0 && drop < with_.calc.totalPenalty + 2 && without.calc.nrInterest === with_.calc.nrInterest && Math.abs(sum - without.calc.finalClosureAmount) < 0.005;
      }),
      { numRuns: 2000 }
    );
  });
  it("when closing later", () => {
    fc.assert(
      fc.property(anyLoan, (form) => {
        const now = closeLater(form);
        const before = oldClosing.closeLater(form);
        if (JSON.stringify(now) !== JSON.stringify(before)) expect(now).toEqual(before);
      }),
      { numRuns: 1000 }
    );
  });
  it("writes rupees the same way", () => {
    for (const v of [0, 5, 999.5, 1000, 99999.99, 100000, 12345678.9, 999999999.99, -46.88, -0.001])
      expect(money(v).replace("-", "")).toBe(oldEngine.money(Math.abs(v)));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2_000_000_000 }), (x) => money(x / 100) === oldEngine.money(x / 100)),
      { numRuns: 5000 }
    );
  });
  it("gives the reference loan its known amount", () => {
    expect(evaluate(loan()).calc.finalClosureAmount).toBe(252015);
    expect(longDate("2026-09-05", "en")).toBe("5 Sep 2026");
  });
});

describe("charts tell the truth", () => {
  it("the pie adds up to the closing amount", () => {
    fc.assert(
      fc.property(anyLoan, (form) => {
        const { calc } = evaluate(form);
        const parts = splitAmount(calc);
        const sum = parts.reduce((a, x) => a + x.value, 0);
        expect(sum).toBeCloseTo(calc.finalClosureAmount, 1);
        const marks = shareMarks(parts.map((x) => x.value), 90);
        if (parts.length) expect(marks.reduce((a, b) => a + b, 0)).toBe(90);
        marks.forEach((m) => expect(m).toBeGreaterThan(0));
      }),
      { numRuns: 3000 }
    );
  });
  it("the steps lead to the closing amount and to what the member pays", () => {
    fc.assert(
      fc.property(anyLoan, (form) => {
        const result = evaluate(form);
        const steps = amountSteps(result);
        let running = 0;
        for (const step of steps) {
          if (step.total) expect(step.value).toBeCloseTo(running, 1);
          else expect(step.from).toBeCloseTo(running, 1);
          running = step.total ? step.value : running + step.value;
        }
        const last = steps[steps.length - 1];
        expect(last.value).toBe(result.hasBalances ? result.adjustment.payable : result.calc.finalClosureAmount);
        // Rounding is a last step of a rupee or so, never a place where a mistake could hide.
        const rounding = steps.find((x) => x.id === "rounding");
        if (rounding) expect(Math.abs(rounding.value)).toBeLessThan(2);
      }),
      { numRuns: 3000 }
    );
  });
  it("real interest adds up to the interest for the whole loan", () => {
    const { calc } = evaluate(loan());
    let sum = 0;
    for (let m = 1; m <= calc.n; m++) sum += realInterest(300000, calc, m);
    expect(sum).toBeCloseTo(calc.totalRBInterest, 1);
  });
  it("the gap in the interest chart is the interest for closing early", () => {
    const { calc } = evaluate(loan());
    let real = calc.delayInterest;
    for (let m = 1; m <= calc.paidCount; m++) real += realInterest(300000, calc, m);
    // Both the EMI interest and the average are rounded before they are multiplied.
    expect(Math.abs(real - calc.paidCount * calc.monthlyInterest - calc.apInterest)).toBeLessThan(calc.n);
  });
  it("long loans keep their first and last month", () => {
    for (const n of [1, 2, 59, 60, 61, 360]) {
      const months = spreadMonths(n);
      expect(months[0]).toBe(1);
      expect(months[months.length - 1]).toBe(n);
      expect(new Set(months).size).toBe(months.length);
    }
  });
});

describe("statement", () => {
  it("shows typed text as text, never as part of the page", () => {
    const form = loan({ memberName: '<img src=x onerror="alert(1)">', loanNo: "A&B" });
    const html = statementHtml("Statement", statementSections(form, evaluate(form)), "Footer");
    expect(html).not.toContain("<img");
    expect(html).toContain("A&#38;B");
    expect(html).toContain("₹2,52,015.00");
  });
  it("gives the file a safe name", () => {
    expect(statementFileName(loan({ loanNo: "../../x" }))).toBe("loan-closure-x-2026-11-13.pdf");
  });
});

it("the privacy policy says the same in both languages", () => {
  const who = { app: "App", publisher: "Maker", email: "a@b.test" };
  const [en, hi] = [privacyPolicy("en", who), privacyPolicy("hi", who)];
  expect(hi.sections.map((x) => x.body.length)).toEqual(en.sections.map((x) => x.body.length));
  for (const policy of [en, hi]) expect(JSON.stringify(policy)).toContain("a@b.test");
});

it("Hindi keeps the blanks to fill in", () => {
  const blanks = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort();
  for (const [english, hindi] of Object.entries(HINDI)) expect([english, blanks(hindi)]).toEqual([english, blanks(english)]);
});

it("the parts of RD and shares always add up to the balance", () => {
  const amount = fc.integer({ min: 0, max: 30_000_000 }).map((x) => x / 100);
  fc.assert(
    fc.property(amount, amount, amount, (rdBalance, rdLocked, shareBalance) => {
      const form = loan({ rdBalance, rdLocked, shareBalance });
      for (const { total, parts } of balanceUse(form, evaluate(form).adjustment)) {
        expect(parts.every((x) => x.value > 0)).toBe(true);
        expect(round2(parts.reduce((a, x) => a + x.value, 0))).toBe(total);
      }
    }),
    { numRuns: 1000 }
  );
});

it("the overview adds up exactly and a backup gives back the same loans", () => {
  const list = [225000, 30000, 111111].map((outstandingPrincipal, i) => ({
    id: String(i),
    savedOn: "2026-11-13",
    form: loan({ outstandingPrincipal, memberName: "आशा " + i, unpaidMonths: i ? [] : ["2026-10"] }),
  }));
  const { total, parts, loans } = overview(list);
  expect(round2(parts.reduce((a, x) => a + x.value, 0))).toBe(total);
  expect(round2(loans.reduce((a, x) => a + x.amount, 0))).toBe(total);
  expect(loans.map((x) => x.id)).toEqual(["0", "2", "1"]);
  expect(readBackup(backupText(list))).toEqual(list);
});

it("the dots cover the whole screen and the wave goes down and comes back", () => {
  const bands = dotBands(390, 844);
  expect(bands[0].top).toBe(0);
  expect(Math.max(...bands.map((b) => b.top + b.height))).toBeGreaterThan(830);
  const brightest = (step: number) => {
    const lit = bands.map((_, i) => glow(i, bands.length)[step]);
    return lit.indexOf(Math.max(...lit));
  };
  expect([0, 24, 48].map(brightest)).toEqual([0, bands.length - 1, 0]);
});
