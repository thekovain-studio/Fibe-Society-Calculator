import { describe, expect, it } from "vitest";
import { applyLoanRounding, money, monthIndex, monthKeyFromIndex, monthLabel, round2 } from "../src/loanEngine";
import { close, unpaid } from "./loan";

describe("society reference cases", () => {
  // Expected values are from the society backend's own tests (SOP 11.5 and the clean baseline).
  it("closes the clean baseline at 2,52,015", () => {
    const r = close();
    expect(r).toMatchObject({ n: 80, constantEMI: 5344, paidCount: 20, futureCount: 60, apInterest: 27015 });
    expect(r.finalClosureAmount).toBe(252015);
    expect(r.interestSaved).toBe(68625);
  });

  it("closes 3,00,000 over 40 months with November unpaid at 2,90,100", () => {
    const r = close({ monthlyPrincipal: 7500, outstandingPrincipal: 277500, asOfDate: "2026-12-10", ...unpaid("2026-11") });
    expect(r).toMatchObject({ constantEMI: 9188, paidCount: 3, futureCount: 36, nrPrincipal: 7500, nrInterest: 1688, apInterest: 10818 });
    expect(r.finalClosureAmount).toBe(290100);
  });
});

describe("paid instalments when the monthly principal has paise", () => {
  it("counts all 21 paid instalments of 5,00,000 over 24 months", () => {
    const r = close({ loanAmt: 500000, monthlyPrincipal: 20833.33, outstandingPrincipal: 62500.07 });
    // Average principal (62,500.07 + 20,833.33) / 2 costs 416.67 a month: (3,021 - 416.67) x 3 = 7,813
    expect(r).toMatchObject({ paidCount: 21, futureCount: 3, monthlyInterest: 3021, apInterest: 7813 });
    expect(r.finalClosureAmount).toBe(70313);
  });

  it("is right for every instalment of common loans", () => {
    const wrong: string[] = [];
    for (const loanAmt of [50000, 100000, 150000, 200000, 250000, 300000, 400000, 500000])
      for (const n of [12, 18, 24, 30, 36, 40, 48, 60, 72, 80, 84, 96, 120]) {
        const monthlyPrincipal = Math.round((loanAmt / n) * 100) / 100;
        for (let paid = 1; paid < n; paid++) {
          const outstandingPrincipal = Math.round((loanAmt - monthlyPrincipal * paid) * 100) / 100;
          const counted = close({ loanAmt, monthlyPrincipal, outstandingPrincipal }).paidCount;
          if (counted !== paid) wrong.push(`${loanAmt}/${n}: ${paid} paid, counted ${counted}`);
        }
      }
    expect(wrong).toEqual([]);
  });

  it("does not count an instalment that is a few paise short", () => {
    expect(close({ outstandingPrincipal: 225000.05 }).paidCount).toBe(19);
  });
});

describe("EMI, worked out by hand", () => {
  // Interest on the reducing balance: 1% x 3,750 x (80 x 81 / 2) = 1,21,500. Slot: 3,000 a month.
  it("adds one month of interest for slot 1 and two for slot 2", () => {
    expect(close({ slot: 1 })).toMatchObject({ totalRBInterest: 121500, delayInterest: 3000 });
    expect(close({ slot: 2 })).toMatchObject({ totalRBInterest: 121500, delayInterest: 6000 });
  });
  it.each([
    ["NEAREST", 1594],
    ["FLOOR", 1593],
    ["CEIL", 1594],
  ] as const)("rounds 1,593.75 interest a month %s", (roundingMode, expected) => {
    expect(close({ roundingMode }).monthlyInterest).toBe(expected);
  });
  it("charges no interest at 0%", () => {
    expect(close({ annualRate: 0 })).toMatchObject({ constantEMI: 3750, finalClosureAmount: 225000 });
  });
});

describe("penalty", () => {
  const penalty = (asOfDate: string, from: string, to = from) => close({ asOfDate, ...unpaid(from, to) }).totalPenalty;
  it.each([
    ["2026-11-01", 0],
    ["2026-11-15", 0],
    ["2026-11-16", 9.38],
    ["2026-11-30", 9.38],
  ])("in the closing month, on %s, is %d", (date, expected) => expect(penalty(date, "2026-11")).toBe(expected));
  it("is 1.25% for each month late, not compounded", () => {
    expect(penalty("2026-11-13", "2026-10")).toBe(46.88);
    expect(penalty("2026-11-13", "2026-09")).toBe(93.75);
    expect(penalty("2026-11-13", "2026-09", "2026-10")).toBe(140.63);
  });
  it("counts months late across a new year and a leap February", () => {
    expect(penalty("2027-01-05", "2026-12")).toBe(46.88);
    expect(penalty("2028-03-01", "2028-02")).toBe(46.88);
    expect(penalty("2028-02-29", "2028-02")).toBe(9.38);
  });
  it("follows the choice for the closing month", () => {
    const at = (currentMonthMode: "TIER_0" | "TIER_1" | "EXCLUDE", asOfDate: string) =>
      close({ asOfDate, currentMonthMode, ...unpaid("2026-11") });
    expect(at("TIER_0", "2026-11-28").totalPenalty).toBe(0);
    expect(at("TIER_1", "2026-11-02").totalPenalty).toBe(9.38);
    expect(at("EXCLUDE", "2026-11-28").nrRows).toHaveLength(0);
  });
  it("is charged only on the part not paid", () => {
    const r = close({ ...unpaid("2026-10"), paidOverrides: { "2026-10": 1750 } });
    expect(r.nrRows[0]).toMatchObject({ unpaidPrincipal: 2000, penaltyAmount: 25, normalInterest: 1594 });
  });
});

describe("unpaid months", () => {
  it("drops a month once its principal is fully paid", () => {
    const r = close({ ...unpaid("2026-10"), paidOverrides: { "2026-10": 9999 } });
    expect(r).toMatchObject({ nrUnpaidCount: 0, nrCombinedTotal: 0 });
  });
  it("counts a month once when ranges overlap, and sorts the months", () => {
    const r = close({
      hasNR: true,
      nrIntervals: [
        { fromDate: "2026-09-01", toDate: "2026-10-28" },
        { fromDate: "2026-07-01", toDate: "2026-09-28" },
      ],
    });
    expect(r.nrRows.map((x) => x.monthKey)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10"]);
  });
  it("ignores months after the closing date and backwards ranges", () => {
    expect(close(unpaid("2026-12", "2027-02")).nrRows).toHaveLength(0);
    expect(close(unpaid("2026-10", "2026-08")).nrRows).toHaveLength(0);
  });
});

describe("deductions", () => {
  it("come off principal and interest separately", () => {
    const r = close({ principalAdjustment: 25000, interestAdjustment: 7015 });
    expect(r).toMatchObject({ netClosurePrincipal: 200000, netClosureInterest: 20000, finalClosureAmount: 220000 });
  });
  it("never take the amount below zero", () => {
    expect(close({ principalAdjustment: 9e8, interestAdjustment: 9e8 }).finalClosureAmount).toBe(0);
  });
});

describe("empty and wrong inputs", () => {
  it("gives a number, never NaN or Infinity", () => {
    for (const change of [{ loanAmt: 0 }, { monthlyPrincipal: 0 }, { outstandingPrincipal: 0 }, { loanAmt: 0, monthlyPrincipal: 0, outstandingPrincipal: 0 }])
      for (const [key, value] of Object.entries(close(change)))
        if (typeof value === "number") expect(value, key).toSatisfy(Number.isFinite);
  });
});

describe("helpers", () => {
  it("rounds and formats Indian rupees", () => {
    expect(round2(1.005)).toBe(1.01);
    expect([applyLoanRounding(2.5, "NEAREST"), applyLoanRounding(2.9, "FLOOR"), applyLoanRounding(2.1, "CEIL")]).toEqual([3, 2, 3]);
    expect(money(12345678.9)).toBe("₹1,23,45,678.90");
  });
  it("turns months into numbers and back", () => {
    expect(monthKeyFromIndex(monthIndex("2026-12-31"))).toBe("2026-12");
    expect(monthLabel(monthIndex("2027-01-01"))).toBe("Jan 2027");
  });
});
