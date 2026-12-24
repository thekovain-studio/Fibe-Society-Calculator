import type { LoanType } from "../calc/rules";
import { MOST } from "../loanEngine";
import { asLocalDate } from "../loanForm";
import { COMING, eventsFrom, isOn, type SocietyEvent } from "./calendar";
import { Refusal } from "./link";
import { read, type Look } from "./session";

/*
 * What staff see from the society's records, besides a member's loans. All of
 * it is only shown: nothing here is kept on the phone or sent to the server.
 */
type Raw = Record<string, unknown>;
const raw = (x: unknown): Raw => (x && typeof x === "object" && !Array.isArray(x) ? (x as Raw) : {});
const list = (x: unknown): Raw[] => (Array.isArray(x) ? x.map(raw) : []);
const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x).trim() : "");
const day = (x: unknown) => {
  const at = text(x);
  if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return at;
  // With a clock time it is the day it is here, not in London.
  return /^\d{4}-\d{2}-\d{2}T/.test(at) && !Number.isNaN(Date.parse(at)) ? asLocalDate(new Date(at)) : "";
};
/** A balance can be below zero. Anything that is not a number is null, never zero. */
const sum = (x: unknown): number | null => {
  const n = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN;
  return Math.abs(n) <= MOST ? n : null;
};
/** An answer without this figure would mislead, so the whole answer is refused. */
const need = (x: unknown) => {
  const n = sum(x);
  if (n === null) throw new Refusal(502, "NOT_UNDERSTOOD");
  return n;
};
const get = (path: string, signal?: AbortSignal, look: Look = true) => read(`staff-app/${path}`, { signal, look });
const member = (no: string) => `members/${encodeURIComponent(no)}`;

/* ---------- What this user may open ---------- */

export type Feature = "eligibility" | "saakh" | "ledger" | "retiring" | "insurance" | "figures";
const ANY = "*";
/** The desktop's windows that give each of these. The server decides; the app only says it beforehand. */
const RIGHTS: Record<Feature, string[]> = {
  eligibility: [ANY],
  saakh: ["SAAKH_SCORE", "MEMBER_COMPLETE_DETAIL", "LOAN_APP", "MEMBER_MASTER"],
  ledger: ["MEMBER_LEDGER_REPORT", "MEMBER_LEDGER", "MEMBER_DETAIL_LEDGER", "DETAIL_LEDGER", "MEMBER_LOAN_LEDGER"],
  retiring: ["MEMBER_STATUS"],
  insurance: ["GROUP_INSURANCE"],
  figures: [ANY],
};
export const FEATURES = Object.keys(RIGHTS) as Feature[];
/** From the sign-in. Null means everything, as for an administrator; undefined that the server did not say. */
export const featuresFrom = (allowed: unknown): Feature[] | undefined =>
  allowed === null
    ? FEATURES
    : Array.isArray(allowed)
      ? FEATURES.filter((f) => RIGHTS[f].some((x) => (x === ANY ? allowed.some((a) => a !== "STAFF_MOBILE_APP") : allowed.includes(x))))
      : undefined;

/* ---------- One member ---------- */

export interface Eligibility {
  ruleApplies: boolean;
  allowed: boolean;
  /** In the server's own words. */
  message: string;
  amount: number;
  running: number;
  sanctioned: number;
  total: number;
  limit: number;
  /** What still fits under the limit. */
  room: number;
  /** Only for a loan against RD. */
  againstRd: { total: number; locked: number; free: number; most: number } | null;
  rd: { percent: number; needed: number; has: number; short: number };
  shares: { percent: number; needed: number; has: number; short: number };
  /** What the member is paid after the shortfall is held back. */
  inHand: number;
}
export const eligibilityFrom = (answer: unknown): Eligibility => {
  const x = raw(answer);
  const ruleApplies = x.ruleApplies !== false;
  const againstRd = x.rdBacked === true;
  // A loan against RD, or one without rules, has no such figures.
  const held = (v: unknown) => (againstRd || !ruleApplies ? (sum(v) ?? 0) : need(v));
  const [amount, total, limit] = [need(x.loanAmount), need(x.totalExposure), need(x.maxLimit)];
  const sanctioned = sum(x.sanctionedNotPaid) ?? 0;
  return {
    ruleApplies,
    allowed: x.isEligible === true,
    message: text(x.message),
    amount,
    running: held(x.existingOutstanding),
    sanctioned,
    total,
    limit,
    room: Math.max(0, limit - (total - amount) - sanctioned),
    againstRd: againstRd ? { total: need(x.totalRd), locked: need(x.lockedRd), free: need(x.freeRd), most: need(x.maxLoanAmount) } : null,
    rd: { percent: held(x.rdPct), needed: held(x.requiredRd), has: held(x.currentRd), short: held(x.rdShortfall) },
    shares: { percent: held(x.sharePct), needed: held(x.requiredShare), has: held(x.currentShare), short: held(x.shareShortfall) },
    inHand: held(x.netDisbursement),
  };
};
export const readEligibility = async (no: string, type: LoanType, amount: number, signal?: AbortSignal) =>
  eligibilityFrom(await get(`${member(no)}/eligibility?loanType=${type}&amount=${amount}`, signal));

export interface Saakh {
  score: number;
  tier: string;
  factors: Array<{ name: string; score: number; most: number; about: string; poor: boolean }>;
  verdict: "YES" | "CONDITIONAL" | "NO" | "";
  suggested: number;
  months: number;
  tips: string[];
}
export const saakhFrom = (answer: unknown): Saakh => {
  const x = raw(answer);
  const e = raw(x.eligibility);
  return {
    score: need(x.totalScore),
    tier: text(x.tier),
    factors: list(x.factors).map((f) => ({ name: text(f.name), score: need(f.score), most: need(f.maxScore), about: text(f.description), poor: f.status === "poor" })),
    verdict: (["YES", "CONDITIONAL", "NO"] as const).find((v) => v === e.eligible) ?? "",
    suggested: sum(e.recommendedAmount) ?? 0,
    months: sum(e.recommendedTenure) ?? 0,
    tips: Array.isArray(x.improvementTips) ? x.improvementTips.map(text).filter(Boolean) : [],
  };
};
export const readSaakh = async (no: string, signal?: AbortSignal) => saakhFrom(await get(`${member(no)}/saakh`, signal));

export interface Status {
  active: boolean;
  retiresOn: string;
  retired: boolean;
}
export const statusFrom = (answer: unknown): Status => {
  const x = raw(answer);
  if (typeof x.active !== "boolean") throw new Refusal(502, "NOT_UNDERSTOOD");
  return { active: x.active, retiresOn: day(x.retirementDate), retired: x.retired === true };
};
export const readStatus = async (no: string, signal?: AbortSignal) => statusFrom(await get(`${member(no)}/status`, signal));

export interface Entry {
  date: string;
  head: string;
  voucher: string;
  about: string;
  /** Taken from the member's account, or put into it. */
  debit: number;
  credit: number;
}
export interface Ledger {
  entries: Entry[];
  debit: number;
  credit: number;
}
export const ledgerFrom = (answer: unknown): Ledger => {
  const x = raw(answer);
  if (!Array.isArray(x.entries)) throw new Refusal(502, "NOT_UNDERSTOOD");
  const entries = list(x.entries).map((e) => ({
    date: day(e.date),
    head: text(e.accountHead),
    voucher: text(e.voucherNo),
    about: text(e.particulars),
    debit: need(e.debit),
    credit: need(e.credit),
  }));
  return { entries: entries.reverse(), debit: need(x.totalDebits), credit: need(x.totalCredits) };
};
export const readLedger = async (no: string, from: string, to: string, signal?: AbortSignal) =>
  ledgerFrom(await get(`${member(no)}/ledger?from=${from}&to=${to}`, signal));

/* ---------- The society ---------- */

export interface Notice {
  id: number;
  title: string;
  message: string;
  by: string;
  at: string;
  important: boolean;
  /** Only this person sees it. */
  own: boolean;
}
export const noticesFrom = (answer: unknown): Notice[] => {
  if (!Array.isArray(answer)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return list(answer).map((x) => ({
    id: need(x.id),
    title: text(x.title),
    message: text(x.message),
    by: text(x.postedBy),
    at: text(x.createdAt),
    important: x.isImportant === true || x.type === "warning",
    own: x.isPrivate === true,
  }));
};
export const readNotices = async (signal?: AbortSignal, look?: Look) => noticesFrom(await get("notices", signal, look));

export interface Alert {
  id: number;
  title: string;
  about: string;
  urgent: boolean;
  memberNo: string;
  memberName: string;
  at: string;
}
export const alertsFrom = (answer: unknown): { total: number; items: Alert[] } => {
  const x = raw(answer);
  if (!Array.isArray(x.rows)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return {
    total: need(x.total),
    items: list(x.rows).map((r) => ({
      id: need(r.id),
      title: text(r.title),
      about: text(r.body),
      urgent: r.severity === "error",
      memberNo: text(r.memberNo),
      memberName: text(r.memberName),
      at: text(r.createdAt),
    })),
  };
};
export const readAlerts = async (signal?: AbortSignal, look?: Look) => alertsFrom(await get("alerts?limit=100", signal, look));

export type Leaving = "upcoming" | "retired-rd" | "ready";
export interface Retiree {
  memberNo: string;
  name: string;
  office: string;
  date: string;
  rd: number;
  loans: number;
}
export const retireesFrom = (answer: unknown): { total: number; items: Retiree[] } => {
  const x = raw(answer);
  if (!Array.isArray(x.rows)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return {
    total: need(x.total),
    items: list(x.rows).map((r) => ({
      memberNo: text(r.memberNo),
      name: text(r.name),
      office: text(r.officeName),
      date: day(r.retirementDate),
      rd: need(r.rdBalance),
      loans: need(r.loanBalance),
    })),
  };
};
export const readRetirees = async (which: Leaving, months: number, signal?: AbortSignal) =>
  retireesFrom(await get(`retiring?category=${which}&months=${months}`, signal));

export interface InsuranceYear {
  label: string;
  now: boolean;
  run: { sum: number; perMember: number; members: number; charged: number; on: string; voucher: string } | null;
}
export const insuranceFrom = (answer: unknown): InsuranceYear[] => {
  const x = raw(answer);
  if (!Array.isArray(x.years)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return list(x.years).map((y) => {
    const r = raw(y.run);
    return {
      label: text(y.label),
      now: y.yearcode === x.currentYearcode,
      run: y.run
        ? { sum: need(r.lumpSum), perMember: need(r.perMemberAmount), members: need(r.chargedMembers), charged: need(r.totalCharged), on: day(r.postingDate), voucher: text(r.voucherNo) }
        : null,
    };
  });
};
export const readInsurance = async (signal?: AbortSignal) => insuranceFrom(await get("insurance", signal));

type Count = { count: number; amount: number };
/** A part the server could not work out is null and is left out. */
export interface Figures {
  shares: number | null;
  compulsory: number | null;
  savings: Count | null;
  applications: { pending: Count; sanctioned: Count; paid: Count } | null;
  newMembers: { now: number; before: number } | null;
  demand: { asked: number; got: number } | null;
  rd: { asked: number; got: number; unpaid: number } | null;
  cash: Array<{ date: string; receipts: number; payments: number; closing: number }>;
}
export const figuresFrom = (answer: unknown): Figures => {
  const x = raw(answer);
  const part = <V>(v: unknown, make: (r: Raw) => V): V | null => (v && typeof v === "object" ? make(raw(v)) : null);
  const count = (v: unknown): Count => ({ count: need(raw(v).count), amount: need(raw(v).amount) });
  if (!("deposits" in x)) throw new Refusal(502, "NOT_UNDERSTOOD");
  const deposits = raw(x.deposits);
  return {
    shares: sum(deposits.shares),
    compulsory: sum(deposits.compulsory),
    savings: part(deposits.savings, count),
    applications: part(x.applications, (r) => ({ pending: count(r.pending), sanctioned: count(r.sanctioned), paid: count(r.disbursedThisMonth) })),
    newMembers: part(x.members, (r) => ({ now: need(r.newThisMonth), before: need(r.newLastMonth) })),
    demand: part(x.demand, (r) => ({ asked: need(r.demand), got: need(r.recovered) })),
    rd: part(x.rdDues, (r) => ({ asked: need(r.expected), got: need(r.paid), unpaid: need(r.unpaidMembers) })),
    cash: list(x.cash).map((r) => ({ date: day(r.date), receipts: need(r.receipts), payments: need(r.payments), closing: need(r.closing) })),
  };
};
export const readFigures = async (signal?: AbortSignal) => figuresFrom(await get("figures", signal));

/* ---------- Home ---------- */

export interface Today {
  events: SocietyEvent[];
  notices: Notice[];
  alerts: number;
}
/** For Home. What cannot be read is left out, because the screens themselves say why. It asks only at the server's known address and never searches the network. */
export const readToday = async (now: string, signal?: AbortSignal): Promise<Today> => {
  const quiet = <V>(x: Promise<V>, none: V) => x.catch(() => none);
  const [events, notices, alerts] = await Promise.all([
    quiet(get(`calendar/${COMING}`, signal, false).then(eventsFrom), []),
    quiet(readNotices(signal, false), []),
    quiet(readAlerts(signal, false).then((x) => x.total), 0),
  ]);
  return { events: events.filter((x) => isOn(x, now)), notices: notices.filter((x) => x.important && !x.own), alerts };
};
