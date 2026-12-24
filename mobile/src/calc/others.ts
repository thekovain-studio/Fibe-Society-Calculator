import { longDate, monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import { today } from "../loanForm";
import { define, months, percent, rupees, yearOf, yearText, type Movement, type RdState } from "./kit";
import * as maths from "./maths";

const YES_NO = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];

/* ---------- Deposits ---------- */

/** Every month on time. `paidOn` is only used for a late one, and starts at the month after. */
export const onTime = (year: number): RdState[] =>
  Array.from({ length: 12 }, (_, i) => ({ state: "ON", paidOn: maths.firstOf(year * 12 + 4 + i) }));
const inYear = (date: string, year: number) => yearOf(date) === year;

export const recurring = define<{
  amount: number; rate: number; year: number; full: "YES" | "NO"; paid: RdState[]; opening: number; changes: Movement[];
}>({
  id: "rd",
  title: "RD interest",
  about: "For one financial year",
  icon: "coins",
  group: "Deposits",
  sections: [
    {
      title: "Recurring deposit",
      fields: [
        { kind: "amount", key: "amount", label: "Paid every month", need: true },
        { kind: "percent", key: "rate", label: "Interest rate", max: 50, yearly: true },
        { kind: "year", key: "year", label: "Financial year" },
        {
          kind: "choice",
          key: "full",
          label: "Full interest for late months",
          help: "Yes if the member qualifies for it. A late month then earns as if it was on time",
          options: YES_NO,
        },
      ],
    },
    { title: "Months", note: "Tap a month to mark it late or not paid", fields: [{ kind: "rdMonths", key: "paid", label: "Months" }] },
    {
      title: "Balance from before",
      note: "Leave this empty for a new RD",
      fields: [
        { kind: "amount", key: "opening", label: "Balance on 1 April", wide: true },
        {
          kind: "movements",
          key: "changes",
          label: "Change",
          add: "Add a change",
          options: [
            { value: "OUT", label: "Taken out" },
            { value: "LOAN", label: "Added from a loan" },
          ],
        },
      ],
    },
  ],
  start: (rules, typed) => {
    const year = typed.year ?? yearOf(today());
    return { amount: 0, rate: rules.rd.rate, year, full: "YES", paid: onTime(year), opening: 0, changes: [] };
  },
  // Dates move along with the year.
  change: (patch, v) => {
    if (patch.year === undefined) return patch;
    const move = (date: string) => {
      const key = maths.firstOf(monthIndex(date) + (patch.year! - v.year) * 12).slice(0, 8);
      return key + String(Math.min(28, maths.dayOf(date))).padStart(2, "0");
    };
    return {
      ...patch,
      paid: v.paid.map((m) => ({ ...m, paidOn: move(m.paidOn) })),
      changes: v.changes.map((m) => ({ ...m, date: move(m.date) })),
    };
  },
  check: (v) => {
    const early = v.paid.findIndex((m, i) => m.state === "LATE" && monthIndex(m.paidOn) < v.year * 12 + 3 + i);
    if (early >= 0) return t("{month} is marked late but was paid before it was due", { month: monthYear(v.year * 12 + 3 + early) });
    const changes = v.changes.filter((m) => m.amount > 0);
    if (changes.some((m) => !inYear(m.date, v.year))) return t("A change is outside the financial year");
    let left = v.opening;
    for (const m of [...changes].sort((a, b) => a.date.localeCompare(b.date))) {
      left += m.type === "LOAN" ? m.amount : -m.amount;
      if (left < -0.001) return t("More was taken out than there was");
    }
  },
  work: (v) => {
    const changes = v.changes.filter((m) => m.amount > 0);
    const x = maths.recurring({
      ...v,
      full: v.full === "YES",
      months: v.paid.map((m, i) => ({ paidOn: m.state === "NOT" ? null : m.state === "LATE" ? m.paidOn : maths.firstOf(v.year * 12 + 3 + i) })),
      changes: changes.map((m) => ({ date: m.date, amount: m.amount, kind: m.type as "OUT" | "LOAN" })),
    });
    const mixed = changes.some(
      (a) => a.type === "LOAN" && changes.some((b) => b.type === "OUT" && b.date >= a.date && monthIndex(b.date) === monthIndex(a.date))
    );
    const unpaid = v.paid.filter((m) => m.state === "NOT").length;
    return {
      label: t("Interest for the year"),
      value: x.total,
      note: yearText(v.year),
      charts: [
        {
          kind: "bars",
          title: t("What each month earns"),
          note: t("Earlier months stay in longer"),
          name: t("Interest"),
          items: x.rows.map((r) => ({ label: `${monthYear(r.month)}, ${months(r.held)}`, value: r.interest })),
          start: 0,
        },
      ],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("Interest on the monthly payments"), note: t("As on the society's printed chart"), value: x.onInstalments },
            ...x.periods.map((p) => ({
              label: t("Interest on {amount}", { amount: rupees(p.balance) }),
              note: `${monthYear(p.from)}, ${months(p.months)}`,
              value: p.interest,
            })),
            { label: t("Interest for the year"), value: x.total, strong: true },
          ],
        },
      ],
      table: {
        title: t("Every month"),
        head: [t("Month"), t("Months counted"), t("Interest")],
        rows: x.rows.map((r) => [monthYear(r.month), String(r.held), r.interest]),
      },
      notes: [
        ...(unpaid ? [t("{n} months not paid earn nothing", { n: unpaid })] : []),
        ...(mixed ? [t("Money was added from a loan and then taken out in the same month. The society's system then uses the higher balance for the rest of the year, so check this by hand")] : []),
      ],
    };
  },
});

export const savings = define<{ opening: number; rate: number; from: string; to: string; movements: Movement[] }>({
  id: "savings",
  title: "Savings interest",
  about: "From the balance of every day",
  icon: "wallet",
  group: "Deposits",
  sections: [
    {
      title: "Account",
      fields: [
        { kind: "amount", key: "opening", label: "Balance at the start", need: (v: { movements: Movement[] }) => !v.movements.some((m) => m.amount) },
        { kind: "percent", key: "rate", label: "Interest rate", max: 50, yearly: true },
        { kind: "date", key: "from", label: "From" },
        { kind: "date", key: "to", label: "To", help: "This day counts too" },
      ],
    },
    {
      title: "Deposits and withdrawals",
      fields: [
        {
          kind: "movements",
          key: "movements",
          label: "Deposit or withdrawal",
          add: "Add a deposit or withdrawal",
          options: [
            { value: "IN", label: "Deposit" },
            { value: "OUT", label: "Withdrawal" },
          ],
        },
      ],
    },
  ],
  start: (rules) => ({ opening: 0, rate: rules.savingsRate, from: maths.firstOf(yearOf(today()) * 12 + 3), to: today(), movements: [] }),
  check: (v) => {
    if (v.to < v.from) return t("The last day is before the first day");
    if (v.to >= `${maths.firstOf(monthIndex(v.from) + 12).slice(0, 8)}${v.from.slice(8)}`) return t("Choose one year or less");
    if (v.movements.some((m) => m.amount > 0 && (m.date < v.from || m.date > v.to))) return t("A deposit or withdrawal is outside these dates");
    return undefined;
  },
  work: (v) => {
    const x = maths.savings(
      v.opening,
      v.rate,
      v.from,
      v.to,
      v.movements.map((m) => ({ date: m.date, amount: m.type === "OUT" ? -m.amount : m.amount }))
    );
    return {
      label: t("Interest"),
      value: x.interest,
      note: t("For {n} days", { n: x.days }),
      charts: [],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("Average balance"), value: x.average },
            { label: t("All daily balances added up"), value: x.total },
            { label: t("Interest rate"), note: t("Divided by 365 for each day"), value: percent(v.rate) },
            { label: t("Interest"), value: x.interest },
            { label: t("Balance with interest"), value: maths.round2(x.closing + x.interest), strong: true },
          ],
        },
      ],
      table: {
        title: t("Balance over time"),
        head: [t("From"), t("Days"), t("Balance")],
        rows: x.periods.map((p) => [longDate(p.from), String(p.days), p.balance]),
      },
      notes: x.periods.some((p) => p.balance < 0) ? [t("The balance goes below zero on some days")] : [],
    };
  },
});

/* ---------- Members ---------- */

export const dividend = define<{ rate: number; how: "SAME" | "EACH"; balance: number; held: number; balances: number[] }>({
  id: "dividend",
  title: "Share dividend",
  about: "From the share balances of the year",
  icon: "percent",
  group: "Members",
  sections: [
    {
      title: "Shares",
      fields: [
        { kind: "percent", key: "rate", label: "Dividend rate", max: 100, need: true, wide: true },
        {
          kind: "choice",
          key: "how",
          label: "Share balance",
          options: [
            { value: "SAME", label: "Same all year" },
            { value: "EACH", label: "Month by month" },
          ],
        },
        { kind: "amount", key: "balance", label: "Balance", need: true, show: (v: { how: string }) => v.how === "SAME" },
        { kind: "count", key: "held", label: "Held for", max: 12, suffix: "months", need: true, show: (v: { how: string }) => v.how === "SAME" },
        { kind: "balances", key: "balances", label: "Balance at the end of each month", need: true, show: (v: { how: string }) => v.how === "EACH" },
      ],
    },
  ],
  start: () => ({ rate: 0, how: "SAME", balance: 0, held: 12, balances: Array(12).fill(0) }),
  fromLoan: (form) => ({ balance: form.shareBalance, how: "SAME" }),
  work: (v) => {
    const each = v.how === "EACH";
    const all = each ? v.balances : Array.from({ length: 12 }, (_, i) => (i >= 12 - v.held ? v.balance : 0));
    const x = maths.dividend(v.rate, all);
    const filled = all.filter((b) => b > 0);
    const april = yearOf(today()) * 12 + 3;
    return {
      label: t("Dividend"),
      value: x.dividend,
      note: t("{n} month-end balances counted", { n: filled.length }),
      charts: each
        ? [
            {
              kind: "bars",
              title: t("Balance at the end of each month"),
              name: t("Balance"),
              items: all.map((value, i) => ({ label: monthYear(april + i).split(" ")[0], value })),
              start: 11,
            },
          ]
        : [],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("All month-end balances added up"), value: x.total },
            { label: t("Dividend rate"), note: t("Divided by 12 for each month"), value: percent(v.rate) },
            { label: t("Dividend"), value: x.dividend },
            { label: t("Shares with the dividend added"), value: maths.round2(filled[filled.length - 1] + x.dividend), strong: true },
          ],
        },
      ],
      notes: filled.length < 12 ? [t("A month without a balance earns no dividend")] : [],
    };
  },
});

export const insurance = define<{
  premium: number; members: number; year: number; joined: "NO" | "YES"; joinedOn: string; rd: number;
}>({
  id: "insurance",
  title: "Group insurance",
  about: "One member's part of the premium",
  icon: "shield",
  group: "Members",
  sections: [
    {
      title: "Premium",
      fields: [
        { kind: "amount", key: "premium", label: "Premium for the year", need: true },
        { kind: "count", key: "members", label: "Members covered", max: 1_000_000, need: true },
        { kind: "year", key: "year", label: "Financial year" },
      ],
    },
    {
      title: "Member",
      fields: [
        {
          kind: "choice",
          key: "joined",
          label: "Member for",
          options: [
            { value: "NO", label: "The whole year" },
            { value: "YES", label: "Part of it" },
          ],
        },
        { kind: "date", key: "joinedOn", label: "Joined on", help: "The joining month counts", show: (v: { joined: string }) => v.joined === "YES" },
        { kind: "amount", key: "rd", label: "RD balance", help: "If you want to see what is left", wide: true },
      ],
    },
  ],
  start: () => ({ premium: 0, members: 0, year: yearOf(today()), joined: "NO", joinedOn: today(), rd: 0 }),
  fromLoan: (form) => ({ rd: form.rdBalance }),
  check: (v) => (v.joined === "YES" && yearOf(v.joinedOn) > v.year ? t("The member joined after this financial year") : undefined),
  work: (v) => {
    const x = maths.insurance(v.premium, v.members, v.year, v.joined === "YES" ? v.joinedOn : null);
    const left = maths.round2(v.rd - x.charge);
    return {
      label: t("This member pays"),
      value: x.charge,
      note: t("Rounded up to the next rupee"),
      charts: [],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("Each member for a full year"), value: x.share },
            { label: t("Months counted"), value: String(x.months) },
            { label: t("Before rounding up"), value: x.exact },
            { label: t("This member pays"), value: x.charge, strong: true },
            ...(v.rd ? [{ label: t("RD after this"), value: left }] : []),
          ],
        },
      ],
      notes: [
        t("It is taken from the member's RD"),
        ...(v.rd && left < 0 ? [t("The RD goes below zero. The next loan payout covers it first")] : []),
      ],
    };
  },
});

const FACTOR: Record<string, string> = {
  repayment: "Paying on time",
  penalty: "Loans with a penalty",
  loans: "Number of loans",
  savings: "RD and shares",
  years: "Years as a member",
  guarantor: "Loans guaranteed",
};

export const saakh = define<{
  hadLoans: "YES" | "NO"; repaid: number; activeLoans: number; penaltyLoans: number; suspense: number;
  share: number; rd: number; years: number; guarantorFor: number; clear: "YES" | "NO";
}>({
  id: "saakh",
  title: "Saakh score",
  about: "The member's score out of 10",
  icon: "gauge",
  group: "Members",
  sections: [
    {
      title: "Loans",
      fields: [
        { kind: "choice", key: "hadLoans", label: "Has had a loan", options: YES_NO },
        { kind: "percent", key: "repaid", label: "Repaid on average", help: "Of all loans", max: 100, wide: true, show: (v: { hadLoans: string }) => v.hadLoans === "YES" },
        { kind: "count", key: "activeLoans", label: "Running loans", max: 100 },
        { kind: "count", key: "penaltyLoans", label: "Loans with a penalty", max: 100 },
        { kind: "amount", key: "suspense", label: "Suspense balance", help: "Money not yet put to an account", wide: true },
      ],
    },
    {
      title: "Member",
      fields: [
        { kind: "amount", key: "share", label: "Share balance", need: (v: { rd: number }) => !v.rd },
        { kind: "amount", key: "rd", label: "RD balance" },
        { kind: "count", key: "years", label: "Years as a member", max: 80 },
        { kind: "count", key: "guarantorFor", label: "Loans guaranteed", max: 100 },
        { kind: "choice", key: "clear", label: "Are those loans paid on time?", options: YES_NO, show: (v: { guarantorFor: number }) => v.guarantorFor > 0 },
      ],
    },
  ],
  start: () => ({ hadLoans: "YES", repaid: 100, activeLoans: 0, penaltyLoans: 0, suspense: 0, share: 0, rd: 0, years: 0, guarantorFor: 0, clear: "YES" }),
  fromLoan: (form, { calc }) => ({
    share: form.shareBalance,
    rd: form.rdBalance,
    activeLoans: 1,
    repaid: Math.round((1 - form.outstandingPrincipal / form.loanAmt) * 100),
    penaltyLoans: calc.totalPenalty > 0 ? 1 : 0,
  }),
  work: (v) => {
    const x = maths.saakh({ ...v, hadLoans: v.hadLoans === "YES", guaranteedClear: v.clear === "YES" });
    const points = (n: number) => String(maths.round2(n));
    return {
      label: t("Saakh score"),
      value: `${x.score} / 10`,
      alert: x.score < 5,
      note: t(x.level),
      charts: [
        {
          kind: "meters",
          title: t("What the score is made of"),
          items: x.scores.map((f) => ({
            label: t(FACTOR[f.id]),
            value: f.score,
            of: f.most,
            text: `${points(f.score)} / ${points(f.most)}`,
            alert: f.score < f.most / 2,
          })),
        },
      ],
      groups: [
        {
          title: t("What it means"),
          lines: [
            { label: t("Can get a loan"), value: t(x.score >= 7 ? "Yes" : x.score >= 5 ? "With conditions" : "No") },
            { label: t("Suggested loan"), value: x.suggested, strong: true },
          ],
        },
      ],
      notes: [],
    };
  },
});
