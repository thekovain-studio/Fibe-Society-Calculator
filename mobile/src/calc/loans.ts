import { monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import { today } from "../loanForm";
import { define, months, percent, rupees, type Field, type Result } from "./kit";
import * as maths from "./maths";
import type { LoanRules, LoanType } from "./rules";

const TYPES = [
  { value: "RLN", label: "Regular" },
  { value: "ALN", label: "Emergency" },
  { value: "ELN", label: "Against RD" },
];
const loanType = { kind: "choice", key: "type", label: "Loan type" } as const;
const rate = { kind: "percent", key: "rate", label: "Interest rate", max: 36, yearly: true } as const;
const term = { kind: "count", key: "months", label: "Instalments", max: 600, suffix: "months", need: true } as const;
const appliedOn = {
  kind: "date",
  key: "appliedOn",
  label: "Applied on",
  help: "The day of the month decides the payout slot",
} as const;

const slotText = ({ slot, delay }: maths.Slot) => `${t("Slot {n}", { n: slot })}, ${months(delay)}`;
const overLimit = (amount: number, n: number, { maxAmount, maxMonths }: LoanRules) => [
  ...(amount > maxAmount ? [t("Above the society's limit of {amount} for this loan type", { amount: rupees(maxAmount) })] : []),
  ...(n > maxMonths ? [t("More than the {n} instalments allowed for this loan type", { n: maxMonths })] : []),
];
const emiLines = (x: ReturnType<typeof maths.emi>, carried = 0) => [
  { label: t("Interest over the whole loan"), note: t("On the reducing balance"), value: x.reducing },
  ...(x.delayInterest ? [{ label: t("Added for the payout slot"), note: slotText(x.slot), value: x.delayInterest }] : []),
  ...(carried ? [{ label: t("Interest brought from the old loan"), value: carried }] : []),
  { label: t("Interest in each EMI"), note: t("All the interest, divided equally"), value: x.monthlyInterest },
  { label: t("Monthly principal"), value: x.monthlyPrincipal },
  { label: t("Monthly EMI"), value: x.emi, strong: true },
];

export const emi = define<{ type: LoanType; amount: number; rate: number; months: number; appliedOn: string; paidOutOn: string }>({
  id: "emi",
  title: "Loan EMI",
  about: "The EMI and every instalment",
  icon: "months",
  group: "Loans",
  sections: [
    {
      title: "The loan",
      fields: [
        { ...loanType, options: TYPES },
        { kind: "amount", key: "amount", label: "Loan amount", need: true, wide: true },
        rate,
        term,
        appliedOn,
        { kind: "date", key: "paidOutOn", label: "Paid out on", help: "Decides the month of the first EMI" },
      ],
    },
  ],
  start: (rules, typed) => ({
    type: "RLN",
    amount: 0,
    rate: rules.loans[typed.type ?? "RLN"].rate,
    months: 0,
    appliedOn: today(),
    paidOutOn: typed.appliedOn ?? today(),
  }),
  // Another type of loan brings its own rate.
  change: (patch) => (patch.type ? { ...patch, rate: undefined } : patch),
  check: (v) => (v.paidOutOn < v.appliedOn ? t("The payout is before the day of applying") : undefined),
  work: (v, rules) => {
    const x = maths.emi({ ...v }, rules);
    const rows = maths.schedule(v.amount, v.months, x, v.paidOutOn);
    const total = maths.round2(rows.reduce((a, r) => a + r.total, 0));
    const interest = maths.round2(total - v.amount);
    const bank = maths.round2(maths.bankEmi(v.amount, v.rate, v.months));
    return {
      label: t("Monthly EMI"),
      value: x.emi,
      note: `${monthYear(rows[0].month)} – ${monthYear(rows[rows.length - 1].month)}`,
      charts: [
        {
          kind: "split",
          title: t("What the member pays in all"),
          parts: [
            { label: t("Principal"), value: v.amount, color: "ink" },
            { label: t("Interest"), value: interest, color: "faint" },
          ],
        },
        {
          kind: "bars",
          title: t("How the loan goes down"),
          note: t("Slide along the chart to see any month"),
          name: t("Principal still owed"),
          items: rows.map((r) => ({ label: monthYear(r.month), value: r.left })),
          start: 0,
        },
      ],
      groups: [
        { title: t("How it is worked out"), lines: emiLines(x) },
        {
          title: t("Next to a usual bank loan"),
          lines: [
            { label: t("Bank EMI"), note: t("Only to compare, not charged"), value: bank },
            { label: t(x.emi >= bank ? "The society's EMI is higher by" : "The society's EMI is lower by"), value: Math.abs(maths.round2(x.emi - bank)) },
            { label: t("All payments together"), value: total },
          ],
        },
      ],
      table: {
        title: t("Every instalment"),
        head: [t("Month"), t("EMI"), t("Still owed")],
        rows: rows.map((r, i) => [`${i + 1}. ${monthYear(r.month)}`, r.total, r.left]),
      },
      notes: overLimit(v.amount, v.months, rules.loans[v.type]),
    };
  },
});

export const penalty = define<{ type: LoanType; unpaid: number; due: number; on: string; source: "CASH" | "SALARY" }>({
  id: "penalty",
  title: "Late penalty",
  about: "On one unpaid instalment",
  icon: "clock",
  group: "Loans",
  sections: [
    {
      title: "The instalment",
      fields: [
        { ...loanType, options: TYPES },
        { kind: "amount", key: "unpaid", label: "Principal unpaid", help: "Without interest", need: true, wide: true },
        { kind: "month", key: "due", label: "Month it was due" },
        { kind: "date", key: "on", label: "Paid on" },
        {
          kind: "choice",
          key: "source",
          label: "Paid by",
          options: [
            { value: "CASH", label: "Cash" },
            { value: "SALARY", label: "Salary deduction" },
          ],
        },
      ],
    },
  ],
  start: () => ({ type: "RLN", unpaid: 0, due: monthIndex(today()) - 1, on: today(), source: "CASH" }),
  fromLoan: (form) => ({ unpaid: form.monthlyPrincipal }),
  check: (v) => (monthIndex(v.on) < v.due ? t("It was paid before the month it was due") : undefined),
  work: (v, rules) => {
    const r = rules.loans[v.type];
    const cash = v.source === "CASH";
    const x = maths.penalty(v.unpaid, v.due, v.on, cash, r);
    const later = Array.from({ length: 7 }, (_, i) => maths.penalty(v.unpaid, v.due, i ? maths.firstOf(v.due + i) : `${maths.firstOf(v.due).slice(0, 8)}28`, cash, r));
    return {
      label: t("Penalty"),
      value: x.penalty,
      alert: x.penalty > 0,
      note: x.stage === "none" ? t("Nothing to add") : x.stage === "fee" ? t("Late fee, charged once") : x.monthsLate === 1 ? t("1 month late") : t("{n} months late", { n: x.monthsLate }),
      charts: [
        {
          kind: "bars",
          title: t("How the penalty grows"),
          note: t("If it is paid in one of these months"),
          name: t("Penalty"),
          start: Math.min(6, x.monthsLate),
          items: later.map((p, i) => ({ label: monthYear(v.due + i), value: p.penalty })),
        },
      ],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("Principal unpaid"), value: v.unpaid },
            ...(x.stage === "monthly"
              ? [
                  { label: t("Penalty for each month"), value: percent(maths.round2((r.penaltyRate / 12) * 1000) / 1000) },
                  { label: t("Months late"), value: String(x.monthsLate) },
                ]
              : x.stage === "fee"
                ? [{ label: t("Late fee in the same month"), value: percent(r.lateFee) }]
                : []),
            { label: t("Penalty"), value: x.penalty },
            { label: t("Principal and penalty"), value: maths.round2(v.unpaid + x.penalty), strong: true },
          ],
        },
        {
          title: t("The rule"),
          lines: [
            { label: t("Paid by day {n}", { n: r.graceDay }), value: t("None") },
            { label: t("Later in the same month"), note: t("Not for salary deductions"), value: percent(r.lateFee) },
            { label: t("Every month after that"), note: t("Not compounded"), value: percent(maths.round2((r.penaltyRate / 12) * 1000) / 1000) },
          ],
        },
      ],
      notes: [t("An instalment gets a penalty only once. If one is already recorded, add nothing")],
    };
  },
});

const holdings: Array<Field<"rd" | "share">> = [
  { kind: "amount", key: "rd", label: "RD balance" },
  { kind: "amount", key: "share", label: "Share balance" },
];

export const eligibility = define<{ type: "RLN" | "ALN"; amount: number; owed: number; rd: number; share: number }>({
  id: "eligibility",
  title: "Loan eligibility",
  about: "Can the member take this loan?",
  icon: "check",
  group: "Loans",
  sections: [
    {
      title: "The loan",
      fields: [
        { ...loanType, options: TYPES.slice(0, 2) },
        { kind: "amount", key: "amount", label: "New loan", need: true },
        { kind: "amount", key: "owed", label: "Already owed", help: "On loans of this type" },
      ],
    },
    { title: "Member", fields: holdings },
  ],
  start: () => ({ type: "RLN", amount: 0, owed: 0, rd: 0, share: 0 }),
  fromLoan: (form) => ({ owed: form.outstandingPrincipal, rd: form.rdBalance, share: form.shareBalance }),
  work: (v, rules): Result => {
    const x = maths.eligibility(v.amount, v.owed, v.rd, v.share, rules);
    const e = rules.eligibility;
    const need = (label: string, have: number, of: number, short: number) => ({
      label,
      value: have,
      of,
      alert: short > 0,
      text: `${rupees(have)} / ${rupees(of)}`,
    });
    return {
      label: t(x.allowed ? "The member receives" : "Not eligible"),
      value: x.allowed ? x.inHand : t("No"),
      alert: !x.allowed,
      note: x.allowed
        ? x.short > 0
          ? t("{amount} is held back", { amount: rupees(x.short) })
          : t("Eligible, nothing is held back")
        : t(x.withinLimit ? "RD or shares are too low" : "Above the limit for all loans together"),
      charts: [
        {
          kind: "meters",
          title: t("What the member has and needs"),
          items: [
            need(t("All loans together, and the limit"), x.all, e.limit, x.withinLimit ? 0 : 1),
            need(t("RD balance"), v.rd, maths.round2(x.needRd), x.shortRd),
            need(t("Share balance"), v.share, maths.round2(x.needShare), x.shortShare),
          ],
        },
      ],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("All loans together"), value: maths.round2(x.all) },
            { label: t("RD needed"), note: percent(e.rdPercent), value: maths.round2(x.needRd) },
            { label: t("RD missing"), value: maths.round2(x.shortRd) },
            { label: t("Shares needed"), note: percent(e.sharePercent), value: maths.round2(x.needShare) },
            { label: t("Shares missing"), value: maths.round2(x.shortShare) },
            ...(x.allowed ? [{ label: t("The member receives"), value: x.inHand, strong: true }] : []),
          ],
        },
      ],
      notes: [
        ...(x.allowed && x.short > 0 ? [t("What is held back goes into the member's own RD and shares")] : []),
        ...overLimit(v.amount, 0, rules.loans[v.type]),
      ],
    };
  },
});

export const againstRd = define<{ rd: number; locked: number; wanted: number }>({
  id: "againstRd",
  title: "Loan against RD",
  about: "The most a member can borrow",
  icon: "lock",
  group: "Loans",
  sections: [
    {
      title: "Member",
      fields: [
        { kind: "amount", key: "rd", label: "RD balance", need: true },
        { kind: "amount", key: "locked", label: "RD locked for other loans" },
        { kind: "amount", key: "wanted", label: "Loan wanted", help: "If you want to check an amount", wide: true },
      ],
    },
  ],
  start: () => ({ rd: 0, locked: 0, wanted: 0 }),
  fromLoan: (form) => ({ rd: form.rdBalance, locked: form.rdLocked }),
  work: (v, rules) => {
    const x = maths.againstRd(v.rd, v.locked, rules);
    const limits = [
      { label: t("{n}% of the RD, less what is locked", { n: rules.againstRd.percent }), value: x.byPercent },
      { label: t("Free RD, less {amount} that stays", { amount: rupees(rules.rd.minBalance) }), value: Math.max(0, x.byBalance) },
      { label: t("The society's limit, less what is locked"), value: x.byCeiling },
    ].map((l) => ({ ...l, value: maths.round2(l.value) }));
    const smallest = Math.min(...limits.map((l) => l.value));
    const most = Math.max(1, ...limits.map((l) => l.value));
    const tooMuch = v.wanted > x.most;
    return {
      label: t("The most that can be borrowed"),
      value: x.most,
      alert: x.most === 0 || tooMuch,
      note: v.wanted ? t(tooMuch ? "{amount} is too much" : "{amount} is allowed", { amount: rupees(v.wanted) }) : undefined,
      charts: [
        {
          kind: "meters",
          title: t("The three limits"),
          note: t("The smallest one counts"),
          items: limits.map((l) => ({ ...l, of: most, text: rupees(l.value), alert: l.value === smallest })),
        },
      ],
      groups: [
        {
          title: t("How it is worked out"),
          lines: [
            { label: t("RD balance"), value: v.rd },
            { label: t("RD locked for other loans"), value: v.locked },
            { label: t("Free RD"), value: x.free, strong: true },
          ],
        },
      ],
      notes: [t("Nothing is held back. RD equal to the loan is locked until it is repaid")],
    };
  },
});

export const consolidation = define<{
  type: "RLN" | "ALN"; owed: number; oldInterest: number; amount: number; rate: number; months: number; appliedOn: string;
  rd: number; share: number; rdBelow: number;
}>({
  id: "consolidation",
  title: "Consolidation",
  about: "A new loan on top of an old one",
  icon: "plus",
  group: "Loans",
  sections: [
    {
      title: "Old loan",
      fields: [
        { kind: "amount", key: "owed", label: "Principal still owed", need: true },
        { kind: "amount", key: "oldInterest", label: "Interest and penalty", help: "To settle the old loan" },
      ],
    },
    {
      title: "New loan",
      fields: [{ ...loanType, options: TYPES.slice(0, 2) }, { kind: "amount", key: "amount", label: "New money", need: true, wide: true }, rate, term, appliedOn],
    },
    {
      title: "Member",
      fields: [...holdings, { kind: "amount", key: "rdBelow", label: "RD below zero by", help: "After group insurance. Otherwise leave it empty", wide: true }],
    },
  ],
  start: (rules, typed) => ({
    type: "RLN", owed: 0, oldInterest: 0, amount: 0, rate: rules.loans[typed.type ?? "RLN"].rate, months: 0, appliedOn: today(),
    rd: 0, share: 0, rdBelow: 0,
  }),
  fromLoan: (form, { calc }) => ({
    owed: calc.netClosurePrincipal,
    oldInterest: calc.netClosureInterest,
    rd: form.rdBalance,
    share: form.shareBalance,
  }),
  // Another type of loan brings its own rate.
  change: (patch) => (patch.type ? { ...patch, rate: undefined } : patch),
  check: (v) => (v.rd > 0 && v.rdBelow > 0 ? t("The RD cannot have a balance and be below zero") : undefined),
  work: (v, rules) => {
    const x = maths.consolidation({ ...v, rd: v.rdBelow ? -v.rdBelow : v.rd }, rules);
    return {
      label: t(x.allowed ? "The member receives" : "Not possible"),
      value: x.allowed ? x.inHand : t("No"),
      alert: !x.allowed,
      note: x.allowed ? t("New EMI {amount}", { amount: rupees(x.sized.emi) }) : t("More is held back than the new money"),
      charts: x.allowed
        ? [
            {
              kind: "split",
              title: t("Where the new money goes"),
              parts: [
                { label: t("To the member"), value: x.inHand, color: "ink" },
                { label: t("To settle the old loan"), value: v.oldInterest, color: "faint" },
                { label: t("Into RD and shares"), value: maths.round2(x.forNegativeRd + x.forShare + x.forRd), color: "tick" },
              ],
            },
          ]
        : [],
      groups: [
        {
          title: t("Held back from the new money"),
          lines: [
            { label: t("Interest and penalty of the old loan"), value: v.oldInterest },
            ...(x.forNegativeRd ? [{ label: t("To bring the RD back to zero"), value: x.forNegativeRd }] : []),
            { label: t("Shares missing"), value: x.forShare },
            { label: t("RD missing"), value: x.forRd },
            { label: t("Total"), value: x.held, strong: true },
          ],
        },
        {
          title: t("The new EMI"),
          lines: [
            { label: t("Old and new loan together"), note: t("The EMI is on this amount"), value: x.all },
            ...emiLines(x.sized),
          ],
        },
      ],
      notes: overLimit(x.all, v.months, rules.loans[v.type]),
    };
  },
});

export const reagreement = define<{
  owed: number; carried: number; nrInterest: number; penalty: number; rate: number; months: number;
}>({
  id: "reagreement",
  title: "Re-agreement",
  about: "A new EMI on what is still owed",
  icon: "renew",
  group: "Loans",
  sections: [
    {
      title: "Old loan",
      fields: [
        { kind: "amount", key: "owed", label: "Principal still owed", need: true },
        { kind: "amount", key: "carried", label: "Interest for closing early", help: "Moves into the new EMIs" },
        { kind: "amount", key: "nrInterest", label: "Interest on unpaid months" },
        { kind: "amount", key: "penalty", label: "Penalty" },
      ],
    },
    { title: "New agreement", fields: [rate, term] },
  ],
  start: (rules) => ({ owed: 0, carried: 0, nrInterest: 0, penalty: 0, rate: rules.loans.RLN.rate, months: 0 }),
  fromLoan: (form, { calc }) => ({
    owed: form.outstandingPrincipal,
    // It can come out below zero on a loan with little interest left.
    carried: Math.max(0, calc.apInterest),
    nrInterest: calc.nrInterest,
    penalty: calc.totalPenalty,
    rate: form.annualRate,
  }),
  work: (v, rules) => {
    const x = maths.emi({ ...v, amount: v.owed, appliedOn: today(), noDelay: true }, rules);
    const now = maths.round2(v.nrInterest + v.penalty);
    const total = maths.round2(x.emi * v.months);
    return {
      label: t("New monthly EMI"),
      value: x.emi,
      note: now ? t("{amount} to collect now", { amount: rupees(now) }) : undefined,
      charts: [
        {
          kind: "split",
          title: t("What the member pays in all"),
          parts: [
            { label: t("Principal"), value: v.owed, color: "ink" },
            { label: t("Interest"), value: maths.round2(Math.max(0, total - v.owed)), color: "faint" },
            { label: t("To collect now"), value: now, color: "tick" },
          ],
        },
      ],
      groups: [
        { title: t("How it is worked out"), lines: emiLines(x, v.carried) },
        {
          title: t("To collect now"),
          lines: [
            { label: t("Interest on unpaid months"), value: v.nrInterest },
            { label: t("Penalty"), value: v.penalty },
            { label: t("Total"), value: now, strong: true },
          ],
        },
      ],
      notes: [t("The member receives no money. No interest is added for the payout slot")],
    };
  },
});
