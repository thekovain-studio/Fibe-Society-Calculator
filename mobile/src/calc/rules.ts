import "../storage";
import type { RoundingMode } from "../loanEngine";

/** Regular, Emergency, and Loan against RD. */
export type LoanType = "RLN" | "ALN" | "ELN";

export interface LoanRules {
  /** Percent a year. */
  rate: number;
  maxAmount: number;
  maxMonths: number;
  /** The last day of the month on which an instalment is still on time. */
  graceDay: number;
  /** Percent of the unpaid principal, once, when paid later in the same month. */
  lateFee: number;
  /** Percent a year, for each month after that. */
  penaltyRate: number;
}

/** The society's rates and limits, shared by every calculator. */
export interface Rules {
  loans: Record<LoanType, LoanRules>;
  /** Applying from startDay to the end of the month, or from the 1st to endDay, is slot 1. */
  slot: { startDay: number; endDay: number };
  rounding: RoundingMode;
  eligibility: {
    limit: number;
    rdPercent: number;
    sharePercent: number;
    /** What happens when RD or shares are too low: held back from the payout, no loan, or nothing. */
    shortfall: "DEDUCT" | "BLOCK" | "IGNORE";
  };
  rd: { rate: number; minBalance: number };
  againstRd: { percent: number; ceiling: number };
  savingsRate: number;
}

const loan = (rate: number, maxAmount: number, maxMonths: number): LoanRules => ({
  rate,
  maxAmount,
  maxMonths,
  graceDay: 15,
  lateFee: 0.25,
  penaltyRate: 15,
});

/** The main loan system's usual figures. The penalty is the one the closure calculator uses. */
export const usualRules = (): Rules => ({
  loans: { RLN: loan(12, 500_000, 60), ALN: loan(12, 500_000, 60), ELN: loan(9, 1_000_000, 120) },
  slot: { startDay: 25, endDay: 5 },
  rounding: "NEAREST",
  eligibility: { limit: 1_000_000, rdPercent: 5, sharePercent: 5, shortfall: "DEDUCT" },
  rd: { rate: 7, minBalance: 1000 },
  againstRd: { percent: 90, ceiling: 500_000 },
  savingsRate: 4,
});

/** Fills in `usual` with what was stored, wherever it is the same kind of value. */
const merge = <V>(usual: V, stored: unknown): V => {
  if (typeof usual === "object" && usual) {
    const from = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
    return Object.fromEntries(Object.entries(usual).map(([k, v]) => [k, merge(v, from[k])])) as V;
  }
  if (typeof usual === "number") return typeof stored === "number" && Number.isFinite(stored) && stored >= 0 ? (stored as V) : usual;
  const words = ["NEAREST", "FLOOR", "CEIL"].includes(String(usual)) ? ["NEAREST", "FLOOR", "CEIL"] : ["DEDUCT", "BLOCK", "IGNORE"];
  return words.includes(String(stored)) ? (stored as V) : usual;
};

/** When the rates were last read from the server. Null when they were never, or were changed since. */
const FROM = "fibe-rules-from";
export const readRulesFrom = (): string | null => {
  try {
    const from = JSON.parse(localStorage.getItem(FROM) ?? "null");
    return from?.rules === JSON.stringify(readRules()) ? from.at : null;
  } catch {
    return null;
  }
};
export const writeRulesFrom = (rules: Rules) => {
  try {
    localStorage.setItem(FROM, JSON.stringify({ at: new Date().toISOString(), rules: JSON.stringify(rules) }));
  } catch {
    // only the date is lost
  }
};

const KEY = "fibe-rules";
export const readRules = (): Rules => {
  try {
    return merge(usualRules(), JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return usualRules();
  }
};
export const writeRules = (rules: Rules) => {
  try {
    if (JSON.stringify(rules) === JSON.stringify(usualRules())) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(rules));
  } catch {
    // the change then lasts until the app closes
  }
};
