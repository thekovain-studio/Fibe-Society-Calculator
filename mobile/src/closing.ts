import {
  applyLoanRounding,
  computeLoanClosure,
  monthIndex,
  monthKeyFromIndex,
  round2,
  type CalculationResult,
  type NRInterval,
  type NRRow,
} from "./loanEngine";
import { serverClosing, type LoanForm, type ServerClosing } from "./loanForm";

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

/** Who worked the amount out. "same": the server, and this phone gets exactly the same. */
export type Source = "phone" | "same" | "server";

/** The server's amount and its parts, in place of what this phone worked out. */
const withServer = (own: CalculationResult, form: LoanForm, x: ServerClosing): CalculationResult => {
  const owed = form.outstandingPrincipal;
  const interest = round2(x.amount - owed);
  const early = round2(interest - x.interestDue - x.penaltyDue);
  const netClosurePrincipal = round2(Math.max(0, owed - form.principalAdjustment));
  const netClosureInterest = round2(Math.max(0, interest - form.interestAdjustment));
  const finalClosureAmount = round2(netClosurePrincipal + netClosureInterest);
  const unpaid = form.unpaidMonths.length;
  const remainingScheduledInterest = round2((x.monthsLeft + unpaid) * x.monthlyInterest);
  const remainingEmiTotal = round2(owed + remainingScheduledInterest);
  return {
    ...own,
    monthlyInterest: x.monthlyInterest,
    constantEMI: round2(form.monthlyPrincipal + x.monthlyInterest),
    paidCount: Math.max(0, own.n - x.monthsLeft - unpaid),
    futureCount: x.monthsLeft,
    nrInterest: x.interestDue,
    totalPenalty: x.penaltyDue,
    nrCombinedTotal: round2(own.nrPrincipal + x.interestDue + x.penaltyDue),
    apInterest: early,
    monthlyInterestDiff: x.monthsLeft ? round2(early / x.monthsLeft) : 0,
    grossClosurePrincipal: owed,
    grossInterestPayable: interest,
    netClosurePrincipal,
    netClosureInterest,
    finalClosureAmount,
    remainingEmiTotal,
    remainingPrincipal: owed,
    remainingScheduledInterest,
    interestSaved: Math.max(0, round2(remainingEmiTotal - finalClosureAmount)),
  };
};
/** The figures a person sees. When they all agree, this phone's working explains the server's amount too. */
const SEEN = ["finalClosureAmount", "constantEMI", "paidCount", "futureCount", "nrInterest", "totalPenalty", "apInterest", "grossInterestPayable"] as const;

/** The same loan with no penalty charged. Rounded the way the amount was rounded before. */
const withoutPenalty = (calc: CalculationResult, form: LoanForm, own: boolean): CalculationResult => {
  const whole = own || Number.isInteger(calc.finalClosureAmount);
  const round = (v: number) => (whole ? applyLoanRounding(round2(v), form.roundingMode) : round2(v));
  const free = (row: NRRow): NRRow => ({ ...row, penaltyAmount: 0, monthTotalPayable: round2(row.unpaidPrincipal + row.normalInterest) });
  const owed = calc.grossClosurePrincipal;
  const grossInterestPayable = own ? round(calc.nrInterest + calc.apInterest) : round2(round(owed + calc.grossInterestPayable - calc.totalPenalty) - owed);
  const netClosureInterest = round2(Math.max(0, grossInterestPayable - form.interestAdjustment));
  const finalClosureAmount = own ? round(calc.netClosurePrincipal + netClosureInterest) : round2(calc.netClosurePrincipal + netClosureInterest);
  return {
    ...calc,
    nrRows: calc.nrRows.map(free),
    activeNRRows: calc.activeNRRows.map(free),
    totalPenalty: 0,
    nrCombinedTotal: round2(calc.nrPrincipal + calc.nrInterest),
    grossInterestPayable,
    netClosureInterest,
    finalClosureAmount,
    interestSaved: Math.max(0, round2(calc.remainingEmiTotal - finalClosureAmount)),
  };
};

export const evaluate = (form: LoanForm) => {
  const own = computeLoanClosure({
    ...form,
    hasNR: form.unpaidMonths.length > 0,
    nrIntervals: toIntervals(form.unpaidMonths),
  });
  const given = serverClosing(form);
  const theirs = given && withServer(own, form, given);
  const source: Source = !theirs ? "phone" : SEEN.every((k) => Math.abs(own[k] - theirs[k]) < 0.005) ? "same" : "server";
  const charged = theirs && source === "server" ? theirs : own;
  const calc = form.noPenalty ? withoutPenalty(charged, form, source !== "server") : charged;
  const missing = findMissing(form);
  const problems = given
    ? []
    : form.fromServer?.closing?.noSlot
      ? ["This phone cannot work out this loan after a change. Go back to the server's figures"]
      : findProblems(form, own);
  return {
    calc,
    /** What the penalty would have been. Zero when it is charged. */
    penaltyRemoved: form.noPenalty ? charged.totalPenalty : 0,
    source,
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

export interface Comparison {
  before: number;
  now: number;
  /** The desktop's amount, when only this phone's own working could be compared fairly. */
  desktop: ServerClosing | null;
  /** The figures as they were. */
  back: Partial<LoanForm>;
}

/** The closing amount with and without what was tried: against the server's figures, or without deductions. Null when nothing differs. */
export const compare = (form: LoanForm): Comparison | null => {
  const back: Partial<LoanForm> = { ...(form.fromServer?.figures ?? { principalAdjustment: 0, interestAdjustment: 0 }), noPenalty: false };
  const plain = { ...form, ...back };
  const now = evaluate(form);
  let before = evaluate(plain);
  if (!now.ready || !before.ready) return null;
  // The desktop may count a little differently, and that is not what the change did.
  const mixed = before.source === "server" && now.source === "phone";
  if (mixed) before = evaluate({ ...plain, fromServer: undefined });
  if (!before.ready || before.calc.finalClosureAmount === now.calc.finalClosureAmount) return null;
  return {
    before: before.calc.finalClosureAmount,
    now: now.calc.finalClosureAmount,
    desktop: (mixed && form.fromServer?.closing) || null,
    back,
  };
};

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
