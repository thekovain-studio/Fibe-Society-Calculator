import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeLoanClosure, monthKeyFromIndex, type LoanInputs } from "../src/loanEngine";
import { close } from "./loan";

const pad = (n: number) => String(n).padStart(2, "0");

/** Real-looking loans: whole number of instalments, some paid, some unpaid. */
const loans = fc
  .record({
    n: fc.integer({ min: 2, max: 240 }),
    principal: fc.integer({ min: 100, max: 50_000 }),
    paidShare: fc.double({ min: 0, max: 0.99, noNaN: true }),
    unpaidMonths: fc.integer({ min: 0, max: 24 }),
    annualRate: fc.integer({ min: 0, max: 144 }).map((q) => q / 4),
    slot: fc.constantFrom<1 | 2>(1, 2),
    roundingMode: fc.constantFrom("NEAREST" as const, "FLOOR" as const, "CEIL" as const),
    currentMonthMode: fc.constantFrom("AUTO" as const, "TIER_0" as const, "TIER_1" as const, "EXCLUDE" as const),
    month: fc.integer({ min: 2000 * 12, max: 2099 * 12 + 11 }),
    day: fc.integer({ min: 1, max: 28 }),
  })
  .map((x): LoanInputs => {
    const paid = Math.floor(x.n * x.paidShare);
    const missed = Math.min(x.unpaidMonths, x.n - paid);
    return {
      loanAmt: x.n * x.principal,
      monthlyPrincipal: x.principal,
      outstandingPrincipal: (x.n - paid) * x.principal,
      annualRate: x.annualRate,
      slot: x.slot,
      roundingMode: x.roundingMode,
      principalAdjustment: 0,
      interestAdjustment: 0,
      hasNR: missed > 0,
      nrIntervals: [
        { fromDate: `${monthKeyFromIndex(x.month - missed + 1)}-01`, toDate: `${monthKeyFromIndex(x.month)}-28` },
      ],
      asOfDate: `${monthKeyFromIndex(x.month)}-${pad(x.day)}`,
      currentMonthMode: x.currentMonthMode,
      paidOverrides: {},
    };
  });

const always = (check: (loan: LoanInputs) => void, runs = 20_000) =>
  fc.assert(fc.property(loans, check), { numRuns: runs });

describe("rules that must hold for every loan", () => {
  it("every instalment is paid, unpaid or still to come", () =>
    always((loan) => {
      const r = computeLoanClosure(loan);
      expect(r.paidCount + r.nrUnpaidCount + r.futureCount).toBe(r.n);
    }));

  it("the final amount is a whole, positive rupee amount and the parts add up", () =>
    always((loan) => {
      const r = computeLoanClosure(loan);
      expect(Number.isSafeInteger(r.finalClosureAmount)).toBe(true);
      // Rounding down can leave a tiny loan at minus a few rupees of interest; that is never paid out.
      expect(r.finalClosureAmount).toBe(loan.outstandingPrincipal + Math.max(0, r.grossInterestPayable));
      expect(r.apInterest).toBeGreaterThanOrEqual(-r.n);
    }));

  it("closing a month later never lowers the penalty", () =>
    always((loan) => {
      const [y, m] = loan.asOfDate.split("-").map(Number);
      const later = `${monthKeyFromIndex(y * 12 + m)}-01`;
      expect(computeLoanClosure({ ...loan, asOfDate: later }).totalPenalty).toBeGreaterThanOrEqual(
        computeLoanClosure(loan).totalPenalty
      );
    }));

  it("the same loan always gives the same answer and is not changed", () =>
    always((loan) => {
      const before = JSON.stringify(loan);
      expect(computeLoanClosure(loan)).toEqual(computeLoanClosure(loan));
      expect(JSON.stringify(loan)).toBe(before);
    }, 5_000));
});

describe("any number a person can type", () => {
  const amount = fc.integer({ min: 0, max: 99_999_999_999 }).map((paise) => paise / 100);
  it("never gives NaN, Infinity or a negative final amount", () =>
    fc.assert(
      fc.property(amount, amount, amount, fc.integer({ min: 0, max: 100 }), amount, amount, (a, b, c, rate, d, e) => {
        const r = close({ loanAmt: a, monthlyPrincipal: b, outstandingPrincipal: c, annualRate: rate, principalAdjustment: d, interestAdjustment: e });
        for (const value of Object.values(r)) if (typeof value === "number") expect(Number.isFinite(value)).toBe(true);
        expect(r.finalClosureAmount).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 20_000 }
    ));
});

describe("speed", () => {
  it("handles 100 years of unpaid months in well under a frame", () => {
    const loan = { hasNR: true, nrIntervals: [{ fromDate: "1927-01-01", toDate: "2026-11-28" }] };
    close(loan);
    const start = performance.now();
    for (let i = 0; i < 200; i++) close(loan);
    expect((performance.now() - start) / 200).toBeLessThan(16);
  });
});
