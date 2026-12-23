import { computeLoanClosure, type LoanInputs } from "../src/loanEngine";

/** The reference loan: 3,00,000 at 12%, 3,750 principal a month, 20 of 80 paid. */
export const reference: LoanInputs = {
  loanAmt: 300000,
  monthlyPrincipal: 3750,
  outstandingPrincipal: 225000,
  annualRate: 12,
  slot: 2,
  roundingMode: "NEAREST",
  principalAdjustment: 0,
  interestAdjustment: 0,
  hasNR: false,
  asOfDate: "2026-11-13",
  currentMonthMode: "AUTO",
  paidOverrides: {},
};

export const close = (changes: Partial<LoanInputs> = {}) =>
  computeLoanClosure({ ...reference, ...changes });

/** Unpaid months from one month to another, both included, as YYYY-MM. */
export const unpaid = (from: string, to = from): Partial<LoanInputs> => ({
  hasNR: true,
  nrIntervals: [{ fromDate: `${from}-01`, toDate: `${to}-28` }],
});
