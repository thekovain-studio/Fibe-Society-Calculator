import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { adjustWithRdAndShare, closeLater, evaluate } from "../src/closing";
import { emptyForm, type LoanForm } from "../src/loanForm";

const loan = (changes: Partial<LoanForm> = {}): LoanForm => ({
  ...emptyForm(),
  loanAmt: 300000,
  monthlyPrincipal: 3750,
  outstandingPrincipal: 225000,
  asOfDate: "2026-11-13",
  ...changes,
});
const adjust = (amount: number, rdBalance: number, shareBalance: number, rdLocked = 0) =>
  adjustWithRdAndShare(amount, { rdBalance, shareBalance, rdLocked });

describe("RD and share adjustment", () => {
  it("uses RD first, then shares, and keeps 1,000 in each", () => {
    expect(adjust(100000, 30000, 20000)).toEqual({ fromRd: 29000, fromShare: 19000, payable: 52000 });
  });
  it("does not touch shares when RD is enough", () => {
    expect(adjust(5000, 30000, 20000)).toEqual({ fromRd: 5000, fromShare: 0, payable: 0 });
  });
  it("leaves locked RD alone", () => {
    expect(adjust(100000, 30000, 0, 25000)).toEqual({ fromRd: 4000, fromShare: 0, payable: 96000 });
  });
  it.each([
    [1000, 1000, 0],
    [500, 200, 0],
    [5000, 0, 9000],
  ])("uses nothing with RD %d, shares %d and %d locked", (rd, share, locked) => {
    expect(adjust(100000, rd, share, locked)).toEqual({ fromRd: 0, fromShare: 0, payable: 100000 });
  });
  it("always adds up, to the paisa", () => {
    const paise = fc.integer({ min: 0, max: 100_000_000 }).map((x) => x / 100);
    fc.assert(
      fc.property(paise, paise, paise, paise, (amount, rd, share, locked) => {
        const { fromRd, fromShare, payable } = adjust(amount, rd, share, locked);
        expect(fromRd + fromShare + payable).toBeCloseTo(amount, 2);
        for (const x of [fromRd, fromShare, payable]) expect(x).toBeGreaterThanOrEqual(0);
        if (fromRd) expect(rd - fromRd).toBeGreaterThanOrEqual(locked + 1000 - 0.001);
        if (fromShare) expect(share - fromShare).toBeGreaterThanOrEqual(1000 - 0.001);
      }),
      { numRuns: 5000 }
    );
  });
});

describe("closing later", () => {
  it("starts with closing now, at no extra cost", () => {
    const [now] = closeLater(loan());
    expect(now).toEqual({ months: 0, date: "2026-11-13", amount: 252015, emis: 0, extra: 0 });
  });
  it("matches entering the later figures by hand", () => {
    const later = closeLater(loan())[2];
    const byHand = evaluate(loan({ asOfDate: "2027-02-13", outstandingPrincipal: 225000 - 3 * 3750 })).calc;
    expect(later.date).toBe("2027-02-13");
    expect(later.amount).toBe(byHand.finalClosureAmount);
    expect(later.extra).toBe(later.emis + later.amount - 252015);
  });
  it("uses the last day of a shorter month", () => {
    expect(closeLater(loan({ asOfDate: "2026-08-31" })).map((x) => x.date)).toEqual([
      "2026-08-31",
      "2026-09-30",
      "2026-11-30",
      "2027-02-28",
    ]);
  });
  it("offers only dates before the loan ends", () => {
    expect(closeLater(loan({ outstandingPrincipal: 3750 * 3 })).map((x) => x.months)).toEqual([0, 1]);
  });
  it("adds the growing penalty of a month left unpaid", () => {
    const clean = closeLater(loan())[1];
    const late = closeLater(loan({ unpaidMonths: ["2026-10"] }))[1];
    expect(late.extra).toBeGreaterThan(clean.extra);
  });
  it("gives nothing for figures that do not fit", () => {
    expect(closeLater(loan({ outstandingPrincipal: 400000 }))).toEqual([]);
    expect(closeLater(emptyForm())).toEqual([]);
  });
  it("never makes closing later look cheaper, beyond rounding", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 240 }),
        fc.integer({ min: 100, max: 20000 }),
        fc.nat(240),
        fc.integer({ min: 0, max: 24 }),
        (n, monthly, paid, rate) => {
          const form = loan({
            loanAmt: n * monthly,
            monthlyPrincipal: monthly,
            outstandingPrincipal: (n - (paid % n)) * monthly,
            annualRate: rate,
          });
          const months = n - (paid % n);
          for (const x of closeLater(form)) {
            expect(x.amount).toBeGreaterThanOrEqual((months - x.months) * monthly);
            // Average interest is rounded to the rupee, then multiplied by the months left.
            expect(x.extra).toBeGreaterThanOrEqual(-months);
          }
        }
      ),
      { numRuns: 1000 }
    );
  });
});
