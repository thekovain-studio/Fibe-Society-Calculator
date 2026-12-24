/* What a calculator is made of. One screen draws them all. */
import type { Evaluation } from "../closing";
import { longDate, monthYear, t } from "../i18n";
import { money, monthIndex } from "../loanEngine";
import { today, type LoanForm } from "../loanForm";
import type { IconName } from "../ui/Icon";
import type { Colors } from "../ui/theme";
import type { Rules } from "./rules";

export type CalcId =
  | "emi" | "penalty" | "eligibility" | "againstRd" | "consolidation" | "reagreement"
  | "rd" | "savings" | "dividend" | "insurance" | "saakh";

interface Base<K> {
  key: K;
  label: string;
  help?: string;
  /** Must be filled in before there is an answer. */
  need?: boolean | ((values: never) => boolean);
  wide?: boolean;
  /** Left out when this says no. */
  show?: (values: never) => boolean;
}
export type Field<K = string> = Base<K> &
  (
    | { kind: "amount" }
    | { kind: "percent"; max: number; yearly?: boolean }
    | { kind: "count"; max: number; suffix?: string }
    | { kind: "date" }
    | { kind: "month" }
    | { kind: "year" }
    | { kind: "choice"; options: Array<{ value: string; label: string }> }
    | { kind: "movements"; options: Array<{ value: string; label: string }>; add: string }
    | { kind: "rdMonths" }
    | { kind: "balances" }
  );

export interface Movement {
  date: string;
  type: string;
  amount: number;
}
export type RdState = { state: "ON" | "LATE" | "NOT"; paidOn: string };

/** Numbers are rupees. Anything else is written out already. All texts are in the app's language. */
export interface ResultLine {
  label: string;
  note?: string;
  value: number | string;
  strong?: boolean;
}
export type Chart =
  | { kind: "split"; title: string; parts: Array<{ label: string; value: number; color: keyof Colors }> }
  | { kind: "bars"; title: string; note?: string; name: string; items: Array<{ label: string; value: number }>; start?: number }
  | {
      kind: "meters";
      title: string;
      note?: string;
      items: Array<{ label: string; value: number; of: number; text: string; alert?: boolean }>;
    };
export interface Result {
  label: string;
  value: number | string;
  note?: string;
  alert?: boolean;
  charts: Chart[];
  groups: Array<{ title: string; lines: ResultLine[] }>;
  table?: { title: string; head: string[]; rows: Array<Array<string | number>> };
  /** Things to know or check. */
  notes: string[];
}

export interface Calc<V = Record<string, unknown>> {
  id: CalcId;
  title: string;
  about: string;
  icon: IconName;
  group: "Loans" | "Deposits" | "Members";
  sections: Array<{ title: string; note?: string; fields: Array<Field<keyof V & string>> }>;
  /** Every value before anything is typed. What was typed can change the rest. */
  start: (rules: Rules, typed: Partial<V>) => V;
  /** What else changes along with this. */
  change?: (patch: Partial<V>, values: V) => Partial<V>;
  /** Takes figures over from the loan on the closing screens. */
  fromLoan?: (form: LoanForm, result: Evaluation) => Partial<V>;
  /** Figures that cannot be right, in the app's language. */
  check?: (values: V) => string | undefined;
  work: (values: V, rules: Rules) => Result;
}

export const define = <V extends object>(calc: Calc<V>) => calc as unknown as Calc;

/** ₹3,00,000, with paise only when there are any. */
export const rupees = (value: number) => money(value).replace(/\.00$/, "");
export const percent = (value: number) => `${value}%`;
export const months = (n: number) => (n === 1 ? t("1 month") : t("{n} months", { n }));
/** The April that starts the financial year of a day. */
export const yearOf = (date: string) => Math.floor((monthIndex(date) - 3) / 12);
export const yearText = (year: number) => `${monthYear(year * 12 + 3)} – ${monthYear(year * 12 + 14)}`;

export interface Worked {
  values: Record<string, unknown>;
  /** Labels of what still has to be filled in, in English. */
  missing: string[];
  problem?: string;
  result?: Result;
}

export const isShown = (field: Field, values: object) => !field.show || field.show(values as never);

export const work = (calc: Calc, typed: Record<string, unknown>, rules: Rules): Worked => {
  const values = { ...calc.start(rules, typed), ...typed };
  const missing = calc.sections
    .flatMap((s) => s.fields)
    .filter((f) => (typeof f.need === "function" ? f.need(values as never) : f.need) && isShown(f, values) && isEmpty(values[f.key]))
    .map((f) => f.label);
  if (missing.length) return { values, missing };
  const problem = calc.check?.(values);
  return problem ? { values, missing, problem } : { values, missing, result: calc.work(values, rules) };
};
const isEmpty = (value: unknown) => (Array.isArray(value) ? !value.some(Boolean) : !value);

/** What was entered, for the PDF and the copied text. */
export const fieldText = (field: Field, value: unknown): string | null => {
  const v = value as never;
  switch (field.kind) {
    case "amount":
      return v ? rupees(v) : null;
    case "percent":
      return percent(v);
    case "count":
      return String(v);
    case "date":
      return longDate(v);
    case "month":
      return monthYear(v);
    case "year":
      return yearText(v);
    case "choice":
      return t(field.options.find((o) => o.value === value)?.label ?? "");
    default:
      return null;
  }
};

/* ---------- Kept on the phone ---------- */

export type Typed = Partial<Record<CalcId, Record<string, unknown>>>;
const KEY = "fibe-calcs";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const sameKind = (usual: unknown, value: unknown): boolean => {
  if (typeof usual === "number") return typeof value === "number" && Number.isFinite(value) && value >= 0;
  if (typeof usual === "string") return typeof value === "string" && DATE.test(usual) === DATE.test(value);
  return false;
};
const isList = (field: Field, value: unknown): boolean => {
  if (!Array.isArray(value)) return false;
  if (field.kind === "balances") return value.length === 12 && value.every((x) => sameKind(0, x));
  if (field.kind === "rdMonths")
    return value.length === 12 && value.every((x) => ["ON", "LATE", "NOT"].includes(x?.state) && DATE.test(x.paidOn));
  return (
    field.kind === "movements" &&
    value.every((x) => DATE.test(x?.date) && sameKind(0, x.amount) && field.options.some((o) => o.value === x.type))
  );
};

/** What was typed last time, leaving out anything that no longer fits. A date that meant "today" moves on. */
export const readTyped = (calcs: Calc[], rules: Rules): Typed => {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const typed: Typed = {};
    for (const calc of calcs) {
      const from = stored?.typed?.[calc.id];
      if (!from || typeof from !== "object") continue;
      const usual = calc.start(rules, {});
      const keep = calc.sections
        .flatMap((s) => s.fields)
        .filter((f) => {
          const value = from[f.key];
          if (f.kind === "choice") return f.options.some((o) => o.value === value);
          return Array.isArray(usual[f.key]) ? isList(f, value) : sameKind(usual[f.key], value);
        })
        .map((f) => [f.key, f.kind === "date" && from[f.key] === stored.savedOn ? today() : from[f.key]]);
      if (keep.length) typed[calc.id] = Object.fromEntries(keep);
    }
    return typed;
  } catch {
    return {};
  }
};
export const writeTyped = (typed: Typed) => {
  try {
    if (Object.keys(typed).length) localStorage.setItem(KEY, JSON.stringify({ savedOn: today(), typed }));
    else localStorage.removeItem(KEY);
  } catch {
    // it then lasts until the app closes
  }
};
export const eraseTyped = () => writeTyped({});

/* Calculators that took figures over from a loan read from the server. They are emptied at sign-out. */
const LENT = "fibe-lent";
export const readLent = (): CalcId[] => {
  try {
    const list = JSON.parse(localStorage.getItem(LENT) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
export const addLent = (id: CalcId) => {
  try {
    localStorage.setItem(LENT, JSON.stringify([...new Set([...readLent(), id])]));
    return true;
  } catch {
    return false;
  }
};
export const withoutLent = (typed: Typed): Typed => {
  const lent = readLent();
  return Object.fromEntries(Object.entries(typed).filter(([id]) => !lent.includes(id as CalcId)));
};
export const eraseLent = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (stored?.typed) localStorage.setItem(KEY, JSON.stringify({ ...stored, typed: withoutLent(stored.typed) }));
    localStorage.removeItem(LENT);
  } catch {
    // nothing stored
  }
};
