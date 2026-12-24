/*
 * The society's calculations, the same as in the main loan system, including
 * where it rounds. Dates are YYYY-MM-DD. Nothing here knows about the screen.
 */
import { applyLoanRounding, monthIndex, monthKeyFromIndex } from "../loanEngine";
import type { LoanRules, Rules } from "./rules";

export const round2 = (v: number) => Math.round(v * 100) / 100;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export const dayOf = (date: string) => Number(date.slice(8));
const dayNumber = (date: string) => Math.round(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, dayOf(date)) / 86_400_000);
const dateOf = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
export const firstOf = (index: number) => `${monthKeyFromIndex(index)}-01`;

/* ---------- Loans ---------- */

export interface Slot {
  slot: 1 | 2;
  /** Months of extra interest on the whole loan. */
  delay: number;
  /** Months from the payout to the first EMI. */
  firstDue: number;
}
/** The day of applying decides the slot. Late in the month the first EMI comes a month later still. */
export const slotFor = (date: string, { startDay, endDay }: Rules["slot"]): Slot => {
  const day = dayOf(date);
  const wraps = startDay > endDay;
  if (wraps && day >= startDay) return { slot: 1, delay: 1, firstDue: 2 };
  if (wraps ? day <= endDay : day >= startDay && day <= endDay) return { slot: 1, delay: 1, firstDue: 1 };
  return { slot: 2, delay: 2, firstDue: 2 };
};

/** Equal principal every month, and interest on what is left. */
const reducingInterest = (amount: number, rate: number, months: number) => {
  const principal = round2(amount / months);
  let balance = amount;
  let total = 0;
  for (let i = 1; i <= months; i++) {
    total += round2(balance * (rate / 1200));
    balance = round2(balance - principal);
  }
  return round2(total);
};

export interface EmiInput {
  amount: number;
  rate: number;
  months: number;
  appliedOn: string;
  /** Interest brought from an earlier agreement. */
  carried?: number;
  /** A re-agreement pays no interest for the gap before the first EMI. */
  noDelay?: boolean;
}
export const emi = ({ amount, rate, months, appliedOn, carried = 0, noDelay }: EmiInput, rules: Rules) => {
  const slot = slotFor(appliedOn, rules.slot);
  const reducing = reducingInterest(amount, rate, months);
  const delayInterest = noDelay ? 0 : round2(amount * (rate / 1200) * slot.delay);
  const interest = round2(reducing + delayInterest + round2(carried));
  const monthlyPrincipal = round2(amount / months);
  const monthlyInterest = applyLoanRounding(interest / months, rules.rounding);
  return { slot, reducing, delayInterest, interest, monthlyPrincipal, monthlyInterest, emi: round2(monthlyPrincipal + monthlyInterest) };
};

export interface Instalment {
  month: number;
  principal: number;
  interest: number;
  total: number;
  /** Principal owed after it. */
  left: number;
}
/** What the member pays each month. The last one takes up the paise lost in dividing. */
export const schedule = (amount: number, months: number, sized: ReturnType<typeof emi>, paidOutOn: string): Instalment[] => {
  const first = monthIndex(paidOutOn) + sized.slot.firstDue;
  let balance = round2(amount);
  return Array.from({ length: months }, (_, i) => {
    const principal = i === months - 1 ? round2(balance) : sized.monthlyPrincipal;
    balance = i === months - 1 ? 0 : round2(balance - principal);
    return { month: first + i, principal, interest: sized.monthlyInterest, total: round2(principal + sized.monthlyInterest), left: balance };
  });
};

/** The usual bank EMI, only to compare with. */
export const bankEmi = (amount: number, rate: number, months: number) => {
  const r = rate / 1200;
  if (r === 0) return amount / months;
  const f = Math.pow(1 + r, months);
  return (amount * r * f) / (f - 1);
};

export type PenaltyStage = "none" | "fee" | "monthly";
export interface Penalty {
  stage: PenaltyStage;
  monthsLate: number;
  penalty: number;
}
/** The penalty on one unpaid instalment. `cash` is false for a salary deduction, which pays no same-month fee. */
export const penalty = (unpaid: number, dueMonth: number, on: string, cash: boolean, rules: LoanRules): Penalty => {
  const monthsLate = Math.max(0, monthIndex(on) - dueMonth);
  if (monthsLate > 0)
    return { stage: "monthly", monthsLate, penalty: round2(unpaid * (rules.penaltyRate / 100 / 12) * monthsLate) };
  const lastDay = new Date(Math.floor(dueMonth / 12), (dueMonth % 12) + 1, 0).getDate();
  if (monthIndex(on) < dueMonth || dayOf(on) <= Math.min(rules.graceDay, lastDay) || !cash)
    return { stage: "none", monthsLate: 0, penalty: 0 };
  // The society writes 0.25% as 1% divided by 4.
  return { stage: "fee", monthsLate: 0, penalty: round2((((rules.lateFee * 4) / 100) * unpaid) / 4) };
};

/** RD and shares the member must hold for all their loans of this type together. */
export const requirement = (amount: number, owed: number, rd: number, share: number, { eligibility: e }: Rules) => {
  const all = owed + amount;
  const needRd = all * (e.rdPercent / 100);
  const needShare = all * (e.sharePercent / 100);
  return {
    all,
    needRd,
    needShare,
    shortRd: Math.max(0, needRd - rd),
    shortShare: Math.max(0, needShare - share),
    withinLimit: all <= e.limit,
  };
};
export const eligibility = (amount: number, owed: number, rd: number, share: number, rules: Rules) => {
  const need = requirement(amount, owed, rd, share, rules);
  const mode = rules.eligibility.shortfall;
  const short = mode === "IGNORE" ? 0 : need.shortRd + need.shortShare;
  return {
    ...need,
    short: round2(short),
    allowed: need.withinLimit && !(mode === "BLOCK" && short > 0),
    inHand: round2(Math.max(0, amount - short)),
  };
};

export const againstRd = (rd: number, locked: number, rules: Rules) => {
  const { percent, ceiling } = rules.againstRd;
  const free = Math.max(0, round2(rd - locked));
  const byPercent = Math.max(0, rd * (percent / 100) - locked);
  const byBalance = free - rules.rd.minBalance;
  const byCeiling = Math.max(0, ceiling - locked);
  return { free, byPercent, byBalance, byCeiling, most: Math.max(0, Math.floor(Math.min(byPercent, byBalance, byCeiling))) };
};

export interface ConsolidationInput extends EmiInput {
  /** Still owed on the old loan. `amount` is the new money. */
  owed: number;
  /** Interest and penalty to settle the old loan. */
  oldInterest: number;
  /** Below zero when group insurance was taken from an empty RD. */
  rd: number;
  share: number;
}
export const consolidation = (x: ConsolidationInput, rules: Rules) => {
  const all = round2(x.owed + x.amount);
  const need = requirement(x.amount, x.owed, x.rd, x.share, rules);
  // Taken in this order, and never more than the new money.
  let left = round2(x.amount);
  const take = (value: number) => {
    const taken = Math.max(0, round2(Math.min(value, left)));
    left = round2(left - taken);
    return taken;
  };
  const forNegativeRd = take(round2(Math.max(0, -x.rd)));
  const forShare = take(round2(need.shortShare));
  const forRd = take(round2(need.shortRd));
  const held = round2(x.oldInterest + round2(forNegativeRd + forShare + forRd));
  return {
    all,
    forNegativeRd,
    forShare,
    forRd,
    held,
    allowed: held <= x.amount,
    inHand: round2(x.amount - held),
    sized: emi({ ...x, amount: all }, rules),
  };
};

/* ---------- Deposits ---------- */

export interface Movement {
  date: string;
  /** Money in is positive, money out is negative. */
  amount: number;
}
export interface BalancePeriod {
  from: string;
  to: string;
  days: number;
  balance: number;
}
/** Every day earns on that day's closing balance. */
export const savings = (opening: number, rate: number, from: string, to: string, movements: Movement[]) => {
  const start = dayNumber(from);
  const days = dayNumber(to) - start + 1;
  const sorted = [...movements].sort((a, b) => a.date.localeCompare(b.date));
  let balance = opening;
  let next = 0;
  let total = 0;
  const periods: BalancePeriod[] = [];
  for (let d = 0; d < days; d++) {
    const date = dateOf(start + d);
    while (next < sorted.length && sorted[next].date <= date) balance += sorted[next++].amount;
    total += balance;
    const last = periods[periods.length - 1];
    if (last && last.balance === round2(balance)) {
      last.to = date;
      last.days++;
    } else periods.push({ from: date, to: date, days: 1, balance: round2(balance) });
  }
  return {
    days,
    periods,
    closing: round2(balance),
    average: round2(total / days),
    total: round2(total),
    interest: Math.max(0, round2(total * (rate / 100 / 365))),
  };
};

/** Months an instalment stays in until March: April 12, March 1. */
const monthsToMarch = (month: number) => 12 - ((month + 9) % 12);
/** As on the society's printed chart: interest for 1,000 in whole rupees, then for the instalment. */
export const rdInterest = (amount: number, rate: number, months: number) => {
  const for1000 = Math.floor(Math.round(((1000 * rate * months) / 1200) * 1e6) / 1e6 + 0.5);
  return round2((for1000 * amount) / 1000);
};

export interface RdMonth {
  /** Null when it was never paid. The 1st of the month when on time. */
  paidOn: string | null;
}
export interface RdChange {
  date: string;
  kind: "OUT" | "LOAN";
  amount: number;
}
export const recurring = (
  x: { amount: number; rate: number; year: number; months: RdMonth[]; full: boolean; opening: number; changes: RdChange[] },
) => {
  const april = x.year * 12 + 3;
  const end = april + 12;
  const rows = x.months.map(({ paidOn }, i) => {
    const due = april + i;
    if (!paidOn) return { month: due, paidOn, held: 0, interest: 0 };
    const paid = monthIndex(paidOn);
    const honest = paid >= end ? 0 : monthsToMarch(paid);
    const held = x.full ? Math.max(monthsToMarch(due), honest) : honest;
    return { month: due, paidOn, held, interest: rdInterest(x.amount, x.rate, held) };
  });

  // Money taken out stops earning that same month; money added from a loan starts the month after.
  let balance = x.opening;
  const events = [
    ...(x.opening > 0 ? [{ from: april, balance }] : []),
    ...[...x.changes]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((change) => {
        balance = round2(balance + (change.kind === "LOAN" ? change.amount : -change.amount));
        return { from: monthIndex(change.date) + (change.kind === "LOAN" ? 1 : 0), balance };
      }),
  ].sort((a, b) => a.from - b.from);
  const periods = events.map((event, i) => {
    const until = events[i + 1]?.from ?? end;
    const months = Math.max(0, until - event.from);
    return { ...event, months, interest: round2(event.balance * (x.rate / 100) * (months / 12)) };
  });

  const onInstalments = round2(sum(rows.map((r) => r.interest)));
  const onOpening = round2(sum(periods.map((p) => p.interest)));
  return { rows, periods, onInstalments, onOpening, total: round2(onInstalments + onOpening), closing: balance };
};

/* ---------- Members ---------- */

export const dividend = (rate: number, balances: number[]) => {
  const total = round2(sum(balances));
  return { total, dividend: round2((total * rate) / 1200) };
};

/** Months counted for someone who joined during the year. The joining month counts. */
export const insurance = (premium: number, members: number, year: number, joinedOn: string | null) => {
  const april = year * 12 + 3;
  const months = joinedOn ? Math.min(12, Math.max(0, april + 12 - monthIndex(joinedOn))) : 12;
  const share = premium / members;
  const exact = round2((share * months) / 12);
  return { share: round2(share), months, exact, charge: Math.ceil(exact) };
};

export interface SaakhInput {
  hadLoans: boolean;
  /** Average part repaid over all loans, in percent. */
  repaid: number;
  suspense: number;
  penaltyLoans: number;
  activeLoans: number;
  share: number;
  rd: number;
  years: number;
  guarantorFor: number;
  guaranteedClear: boolean;
}
/** The points for the first limit that is reached. */
const points = (value: number, steps: Array<[from: number, points: number]>, otherwise: number) =>
  steps.find(([from]) => value >= from)?.[1] ?? otherwise;
export type SaakhLevel = "Platinum" | "Gold" | "Silver" | "Bronze" | "Critical";

export const saakh = (x: SaakhInput) => {
  const late = x.suspense > 0;
  const saved = x.share + x.rd;
  const repayment = x.hadLoans ? points(x.repaid, [[90, 3], [70, 2.5], [50, 2], [30, 1.2]], 0.5) : 2;
  const scores = [
    { id: "repayment", score: Math.max(0, repayment - (late ? 0.5 : 0)), most: 3 },
    { id: "penalty", score: Math.min(2, Math.max(0, 2 - x.penaltyLoans * 0.5 - (late ? 0.3 : 0))), most: 2 },
    { id: "loans", score: [1.5, 1.2, 0.8][x.activeLoans] ?? 0.3, most: 1.5 },
    { id: "savings", score: points(saved, [[500_000, 1.5], [300_000, 1.2], [100_000, 0.9], [50_000, 0.6], [10_000, 0.3]], 0.1), most: 1.5 },
    { id: "years", score: points(x.years, [[10, 1], [5, 0.8], [3, 0.6], [1, 0.4]], 0.2), most: 1 },
    { id: "guarantor", score: x.guarantorFor === 0 ? 0.7 : x.guaranteedClear ? 1 : 0.3, most: 1 },
  ] as const;
  const score = parseFloat(sum(scores.map((f) => f.score)).toFixed(1));
  const level: SaakhLevel = score >= 9 ? "Platinum" : score >= 7 ? "Gold" : score >= 5 ? "Silver" : score >= 3 ? "Bronze" : "Critical";
  const thousands = (v: number) => Math.round(v / 1000) * 1000;
  const suggested =
    score >= 7
      ? thousands(Math.min((saved * 3 + x.share) * (score / 10), 1_000_000))
      : score >= 5
        ? thousands(Math.min(saved, 300_000))
        : 0;
  return { scores, score, level, suggested };
};
