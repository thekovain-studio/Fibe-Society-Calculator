import {
  computeLoanClosure,
  monthIndex,
  monthKeyFromIndex,
  round2,
  type CalculationResult,
  type NRInterval,
} from "./loanEngine";
import type { LoanForm } from "./loanForm";

/** The society keeps at least this much in the member's RD and in their shares. */
export const MIN_KEPT = 1000;

export interface Adjustment {
  fromRd: number;
  fromShare: number;
  /** What the member still has to pay. */
  payable: number;
}

/** Uses RD first, then shares, keeping the minimum in each. Same rule as the society backend. */
export const adjustWithRdAndShare = (
  amount: number,
  { rdBalance, rdLocked, shareBalance }: Pick<LoanForm, "rdBalance" | "rdLocked" | "shareBalance">
): Adjustment => {
  const rd = Math.max(0, round2(rdBalance - rdLocked - MIN_KEPT));
  const share = Math.max(0, round2(shareBalance - MIN_KEPT));
  const used = Math.min(amount, round2(rd + share));
  const fromRd = Math.min(used, rd);
  return { fromRd, fromShare: round2(used - fromRd), payable: round2(amount - used) };
};

/**
 * The engine takes date ranges but only looks at their months, so tapped months
 * are grouped into one range per unbroken stretch.
 */
const toIntervals = (months: string[]): NRInterval[] => {
  const sorted = [...new Set(months)].map(monthIndex).sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  for (const m of sorted) {
    const last = runs[runs.length - 1];
    if (last && m === last[1] + 1) last[1] = m;
    else runs.push([m, m]);
  }
  return runs.map(([from, to]) => ({
    fromDate: `${monthKeyFromIndex(from)}-01`,
    toDate: `${monthKeyFromIndex(to)}-28`,
  }));
};

const findMissing = (form: LoanForm): string[] => {
  const missing: string[] = [];
  if (!form.loanAmt) missing.push("Loan amount");
  if (!form.monthlyPrincipal) missing.push("Monthly principal");
  if (!form.outstandingPrincipal) missing.push("Principal still owed");
  return missing;
};

/** Figures that cannot all be right. No closing amount is given while there are any. */
const findProblems = (form: LoanForm, calc: CalculationResult): string[] => {
  const problems: string[] = [];
  if (form.loanAmt > 0 && form.monthlyPrincipal > form.loanAmt)
    problems.push("Monthly principal is more than the loan amount");
  if (form.loanAmt > 0 && form.outstandingPrincipal > form.loanAmt)
    problems.push("Principal still owed is more than the loan amount");
  if (form.outstandingPrincipal > 0 && calc.nrPrincipal > form.outstandingPrincipal)
    problems.push("Unpaid months add up to more than the principal still owed");
  return problems;
};

export const evaluate = (form: LoanForm) => {
  const calc = computeLoanClosure({
    ...form,
    hasNR: form.unpaidMonths.length > 0,
    nrIntervals: toIntervals(form.unpaidMonths),
  });
  const missing = findMissing(form);
  const problems = findProblems(form, calc);
  return {
    calc,
    /** Main figures not entered yet. */
    missing,
    problems,
    /** None of the main figures are entered. */
    blank: missing.length === 3,
    /** The closing amount can be shown and copied. */
    ready: missing.length === 0 && problems.length === 0,
    adjustment: adjustWithRdAndShare(calc.finalClosureAmount, form),
    hasBalances: form.rdBalance > 0 || form.shareBalance > 0,
  };
};

export type Evaluation = ReturnType<typeof evaluate>;

const addMonths = (date: string, months: number): string => {
  const key = monthKeyFromIndex(monthIndex(date) + months);
  const [y, m] = key.split("-").map(Number);
  const day = Math.min(Number(date.slice(8)), new Date(y, m, 0).getDate());
  return `${key}-${String(day).padStart(2, "0")}`;
};

export interface LaterClosing {
  months: number;
  date: string;
  /** Closing amount on that day. */
  amount: number;
  /** EMIs paid until then. */
  emis: number;
  /** EMIs and closing amount together, compared with closing now. */
  extra: number;
}

/** What closing later costs if every EMI until then is paid on time. */
export const closeLater = (form: LoanForm, choices = [0, 1, 3, 6]): LaterClosing[] => {
  const now = evaluate(form);
  if (!now.ready) return [];
  return choices
    .filter((months) => months === 0 || months < now.calc.futureCount)
    .map((months) => {
      const date = addMonths(form.asOfDate, months);
      const { calc } = evaluate({
        ...form,
        asOfDate: date,
        outstandingPrincipal: round2(form.outstandingPrincipal - months * form.monthlyPrincipal),
      });
      const emis = round2(months * calc.constantEMI);
      const extra = round2(emis + calc.finalClosureAmount - now.calc.finalClosureAmount);
      return { months, date, amount: calc.finalClosureAmount, emis, extra };
    });
};
