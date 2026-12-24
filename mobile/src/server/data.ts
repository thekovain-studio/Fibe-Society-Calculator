import { usualRules, type LoanRules, type LoanType, type Rules } from "../calc/rules";
import { MOST } from "../loanEngine";
import type { LoanForm, ServerClosing } from "../loanForm";
import { Refusal } from "./link";
import { read, type Look } from "./session";

type Raw = Record<string, unknown>;
const raw = (x: unknown): Raw => (x && typeof x === "object" && !Array.isArray(x) ? (x as Raw) : {});
const list = (x: unknown): Raw[] => (Array.isArray(x) ? x.map(raw) : []);
const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x).trim() : "");
/** The database writes some amounts as text. Anything that is not an amount is null, never zero. */
const amount = (x: unknown): number | null => {
  const n = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN;
  return n >= 0 && n <= MOST ? n : null;
};

/* ---------- Rates ---------- */

const TYPES: LoanType[] = ["RLN", "ALN", "ELN"];

/** The main system's live rules, in this app's words. The savings rate is not among them. */
export const rulesFrom = (answer: unknown, mine: Rules): Rules => {
  const x = raw(answer);
  const need = (v: unknown) => {
    const n = amount(v);
    if (n === null) throw new Refusal(502, "NOT_UNDERSTOOD");
    return n;
  };
  const word = <W extends string>(v: unknown, words: readonly W[]): W => {
    if (!words.includes(v as W)) throw new Refusal(502, "NOT_UNDERSTOOD");
    return v as W;
  };
  const on = x.penaltyEnabled !== false;
  const loanTypes = raw(x.loanTypes);
  const loans = Object.fromEntries(
    TYPES.map((type): [LoanType, LoanRules] => {
      const r = raw(loanTypes[type]);
      return [
        type,
        {
          rate: need(r.rate),
          maxAmount: need(r.maxAmount),
          maxMonths: need(r.maxInstallments),
          graceDay: need(r.graceDays),
          lateFee: on ? need(r.smPct) / (need(r.smDiv) || 1) : 0,
          penaltyRate: on ? need(r.penalRate) : 0,
        },
      ];
    })
  ) as Rules["loans"];
  const [slot, e, rd, against] = [raw(x.slot), raw(x.eligibility), raw(x.rd), raw(x.loanAgainstRd)];
  return {
    loans,
    slot: { startDay: need(slot.startDay), endDay: need(slot.endDay) },
    rounding: word(x.roundingMode, ["NEAREST", "FLOOR", "CEIL"] as const),
    eligibility: {
      limit: need(e.maxLimit),
      rdPercent: need(e.rdPct),
      sharePercent: need(e.sharePct),
      shortfall: word(e.shortfallMode, ["DEDUCT", "BLOCK", "IGNORE"] as const),
    },
    rd: { rate: need(rd.rate), minBalance: need(rd.minBalanceAfterWithdrawal) },
    againstRd: { percent: need(against.pct), ceiling: need(against.ceiling) },
    savingsRate: mine.savingsRate ?? usualRules().savingsRate,
  };
};
export const readServerRules = async (look: Look) => read("staff-app/rules", { look });

/* ---------- Members ---------- */

export interface MemberName {
  memberNo: string;
  name: string;
}
export const findMembers = async (words: string, signal?: AbortSignal): Promise<MemberName[]> =>
  list(await read(`staff-app/members?q=${encodeURIComponent(words)}`, { signal }))
    .map((x) => ({ memberNo: text(x.memberNo), name: text(x.name) }))
    .filter((x) => x.memberNo);

export interface MemberLoan {
  type: LoanType;
  caseNo: string;
  amount: number;
  monthlyPrincipal: number;
  principalOwed: number;
  rate: number;
  /** Null when the EMI follows neither slot. Then `closing` is always there. */
  slot: 1 | 2 | null;
  unpaidMonths: Array<{ month: string; paid: number }>;
  /** The part of the locked RD that is held for this loan. Null when it is not known. */
  rdHeld: number | null;
  /** The desktop's own closing amount. */
  closing: ServerClosing | null;
}
export interface Member extends MemberName {
  joinedOn: string;
  loans: MemberLoan[];
  /** Loans the server could not give all figures for, and why if it says so. */
  unclear: Array<{ caseNo: string; note: string }>;
  rd: { balance: number; locked: number } | null;
  shares: number | null;
}

const closingFrom = (x: Raw, date: string): ServerClosing | null => {
  const [sum, interestDue, penaltyDue, monthsLeft, monthlyInterest] = [x.closingAmount, x.interestDue, x.penaltyDue, x.monthsLeft, x.monthlyInterest].map(amount);
  if (!date || sum === null || interestDue === null || penaltyDue === null || monthsLeft === null || monthlyInterest === null) return null;
  return { date, amount: sum, interestDue, penaltyDue, monthsLeft, monthlyInterest };
};

const loanFrom = (x: Raw, date: string): MemberLoan | null => {
  const type = TYPES.find((v) => v === x.type);
  const [sum, monthly, owed, rate] = [x.amount, x.monthlyPrincipal, x.principalOwed, x.rate].map(amount);
  const slot = Number(x.slot) === 1 ? 1 : Number(x.slot) === 2 ? 2 : null;
  const closing = closingFrom(x, date);
  if (!type || !sum || !monthly || owed === null || rate === null || (!slot && !closing) || !Array.isArray(x.unpaidMonths)) return null;
  const unpaidMonths = list(x.unpaidMonths).map((m) => ({ month: text(m.month), paid: amount(m.paid ?? 0) }));
  // A month that cannot be read would make the amount too low without anyone noticing.
  if (unpaidMonths.some((m) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month) || m.paid === null)) return null;
  return {
    type,
    caseNo: text(x.caseNo),
    amount: sum,
    monthlyPrincipal: monthly,
    principalOwed: owed,
    rate,
    slot,
    unpaidMonths: unpaidMonths as MemberLoan["unpaidMonths"],
    rdHeld: x.rdHeld === undefined ? 0 : amount(x.rdHeld),
    closing: closing && (slot ? closing : { ...closing, noSlot: true }),
  };
};

export const memberFrom = (answer: unknown): Member => {
  const x = raw(answer);
  if (!text(x.memberNo)) throw new Refusal(502, "NOT_UNDERSTOOD");
  const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}/.test(text(v)) ? text(v).slice(0, 10) : "");
  const all = list(x.loans).map((l) => ({ l, loan: loanFrom(l, day(x.asOf)) }));
  const rd = raw(x.rd);
  const [balance, locked] = [amount(rd.balance), rd.locked === undefined ? 0 : amount(rd.locked)];
  return {
    memberNo: text(x.memberNo),
    name: text(x.name),
    joinedOn: day(x.joinedOn),
    loans: all.flatMap(({ loan }) => (loan ? [loan] : [])),
    unclear: all.flatMap(({ l, loan }) => (loan ? [] : [{ caseNo: text(l.caseNo) || "?", note: text(l.note) }])),
    rd: balance === null || locked === null ? null : { balance, locked },
    shares: amount(raw(x.shares).balance),
  };
};
export const readMember = async (memberNo: string, signal?: AbortSignal) =>
  memberFrom(await read(`staff-app/members/${encodeURIComponent(memberNo)}`, { signal }));

/** Whether what the member pays after RD and shares can be worked out. Half of it would be wrong without anyone noticing. */
export const knowsBalances = (member: Member, loan: MemberLoan) => !!member.rd && member.shares !== null && loan.rdHeld !== null;

/** Puts a member's loan into the closing calculator, and remembers what came from the server and when. */
export const fillLoan = (blank: LoanForm, member: Member, loan: MemberLoan): LoanForm => {
  const { closing } = loan;
  const known = knowsBalances(member, loan);
  const figures: Partial<LoanForm> = {
    memberName: member.name,
    memberNo: member.memberNo,
    loanNo: loan.caseNo,
    loanAmt: loan.amount,
    monthlyPrincipal: loan.monthlyPrincipal,
    outstandingPrincipal: loan.principalOwed,
    annualRate: loan.rate,
    slot: loan.slot ?? blank.slot,
    roundingMode: blank.roundingMode,
    currentMonthMode: blank.currentMonthMode,
    principalAdjustment: 0,
    interestAdjustment: 0,
    noPenalty: false,
    asOfDate: closing?.date ?? blank.asOfDate,
    unpaidMonths: loan.unpaidMonths.map((m) => m.month),
    paidOverrides: Object.fromEntries(loan.unpaidMonths.filter((m) => m.paid).map((m) => [m.month, m.paid])),
    rdBalance: known ? member.rd!.balance : 0,
    // Closing this loan frees its own part of the RD.
    rdLocked: known ? Math.max(0, member.rd!.locked - loan.rdHeld!) : 0,
    shareBalance: known ? member.shares! : 0,
  };
  return { ...blank, ...figures, fromServer: { at: new Date().toISOString(), figures, ...(closing && { closing }) } };
};
