import type { CurrentMonthMode, RoundingMode } from "./loanEngine";

export interface LoanForm {
  memberName: string;
  memberNo: string;
  loanNo: string;
  loanAmt: number;
  monthlyPrincipal: number;
  outstandingPrincipal: number;
  annualRate: number;
  slot: 1 | 2;
  roundingMode: RoundingMode;
  principalAdjustment: number;
  interestAdjustment: number;
  rdBalance: number;
  /** RD held as security for the member's other loans. */
  rdLocked: number;
  shareBalance: number;
  /** The day the loan is being closed, YYYY-MM-DD. */
  asOfDate: string;
  /** Months the member did not pay, as YYYY-MM keys. */
  unpaidMonths: string[];
  currentMonthMode: CurrentMonthMode;
  /** Principal already paid towards an unpaid month, by month key. */
  paidOverrides: Record<string, number>;
}

/** A loan on screen or in the list. `id` is null until it is saved to the list. */
export interface LoanDoc {
  id: string | null;
  form: LoanForm;
}

export interface SavedLoan {
  id: string;
  savedOn: string;
  form: LoanForm;
}

export const today = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** No loan yet, with the usual society rules already chosen. */
export const emptyForm = (): LoanForm => ({
  memberName: "",
  memberNo: "",
  loanNo: "",
  loanAmt: 0,
  monthlyPrincipal: 0,
  outstandingPrincipal: 0,
  annualRate: 12,
  slot: 2,
  roundingMode: "NEAREST",
  principalAdjustment: 0,
  interestAdjustment: 0,
  rdBalance: 0,
  rdLocked: 0,
  shareBalance: 0,
  asOfDate: today(),
  unpaidMonths: [],
  currentMonthMode: "AUTO",
  paidOverrides: {},
});

const isAmount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isText = (v: unknown): v is string => typeof v === "string";

/** Reads a stored loan. Fields added since it was stored get their usual value. */
const readForm = (v: unknown): LoanForm | null => {
  if (!v || typeof v !== "object" || !("loanAmt" in v)) return null;
  const f = { ...emptyForm(), asOfDate: "", ...(v as Partial<LoanForm>) };
  const ok =
    [f.memberName, f.memberNo, f.loanNo].every(isText) &&
    [
      f.loanAmt,
      f.monthlyPrincipal,
      f.outstandingPrincipal,
      f.annualRate,
      f.principalAdjustment,
      f.interestAdjustment,
      f.rdBalance,
      f.rdLocked,
      f.shareBalance,
    ].every(isAmount) &&
    (f.slot === 1 || f.slot === 2) &&
    ["NEAREST", "FLOOR", "CEIL"].includes(f.roundingMode) &&
    ["AUTO", "TIER_0", "TIER_1", "EXCLUDE"].includes(f.currentMonthMode) &&
    /^\d{4}-\d{2}-\d{2}$/.test(f.asOfDate) &&
    Array.isArray(f.unpaidMonths) &&
    f.unpaidMonths.every((m) => /^\d{4}-\d{2}$/.test(String(m))) &&
    !!f.paidOverrides &&
    typeof f.paidOverrides === "object" &&
    Object.values(f.paidOverrides).every(isAmount);
  return ok ? f : null;
};

/** A closing date that meant "today" moves on with the calendar; a chosen date stays. */
export const freshen = (form: LoanForm, savedOn: string): LoanForm =>
  form.asOfDate === savedOn ? { ...form, asOfDate: today() } : form;

const DRAFT = "fibe-loan";
const LIST = "fibe-loans";

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown): boolean => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

/** The loan that was on screen last time. */
export const readDraft = (): LoanDoc | null => {
  const v = read(DRAFT) as { id?: unknown; savedOn?: string; form?: unknown } | null;
  const form = readForm(v?.form);
  return form && { id: isText(v?.id) ? v.id : null, form: freshen(form, v?.savedOn ?? "") };
};
export const writeDraft = (doc: LoanDoc | null) =>
  write(DRAFT, doc && { ...doc, savedOn: today() });

export const readSavedLoans = (): SavedLoan[] => {
  const list = read(LIST);
  if (!Array.isArray(list)) return [];
  return list.flatMap((v): SavedLoan[] => {
    const form = readForm(v?.form);
    return form && isText(v.id) && isText(v.savedOn) ? [{ id: v.id, savedOn: v.savedOn, form }] : [];
  });
};
export const writeSavedLoans = (list: SavedLoan[]) => write(LIST, list.length ? list : null);

/** Removes every loan and the lock from this phone. */
export const eraseEverything = () => {
  for (const key of [DRAFT, LIST, "fibe-lock"]) write(key, null);
};
