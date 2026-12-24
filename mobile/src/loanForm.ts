import "./storage";
import { t } from "./i18n";
import { MOST, type CurrentMonthMode, type RoundingMode } from "./loanEngine";

/** The closing amount the desktop gives for a loan on `date`, and what it is made of. */
export interface ServerClosing {
  date: string;
  /** Before RD and shares are used. */
  amount: number;
  /** Interest of the unpaid months. */
  interestDue: number;
  penaltyDue: number;
  monthsLeft: number;
  /** What the EMI really charges a month. */
  monthlyInterest: number;
  /** The EMI follows neither slot, so this phone cannot work the loan out by itself. */
  noSlot?: boolean;
}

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
  /** Works the loan out as if no penalty was charged. */
  noPenalty: boolean;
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
  /** Set when the loan was read from the society's server: when, and which figures. Removed from the phone at sign-out. */
  fromServer?: { at: string; figures: Partial<LoanForm>; closing?: ServerClosing };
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

/** What to call a loan in a list. */
export const nameOf = (form: LoanForm) =>
  form.memberName || (form.memberNo && `${t("Member")} ${form.memberNo}`) || form.loanNo || t("Loan without a name");

/** The date on this phone's clock, as 2026-12-24. */
export const asLocalDate = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const today = (): string => asLocalDate(new Date());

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
  noPenalty: false,
  rdBalance: 0,
  rdLocked: 0,
  shareBalance: 0,
  asOfDate: today(),
  unpaidMonths: [],
  currentMonthMode: "AUTO",
  paidOverrides: {},
});

const isAmount = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= MOST;
/** A day or a month that the calendar can have. */
export const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const isText = (v: unknown): v is string => typeof v === "string";
const isClosing = (x: ServerClosing) =>
  !!x && DATE.test(x.date) && [x.amount, x.interestDue, x.penaltyDue, x.monthsLeft, x.monthlyInterest].every(isAmount);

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
    typeof f.noPenalty === "boolean" &&
    (f.slot === 1 || f.slot === 2) &&
    ["NEAREST", "FLOOR", "CEIL"].includes(f.roundingMode) &&
    ["AUTO", "TIER_0", "TIER_1", "EXCLUDE"].includes(f.currentMonthMode) &&
    DATE.test(f.asOfDate) &&
    Array.isArray(f.unpaidMonths) &&
    f.unpaidMonths.every((m) => MONTH.test(String(m))) &&
    !!f.paidOverrides &&
    typeof f.paidOverrides === "object" &&
    Object.values(f.paidOverrides).every(isAmount) &&
    (f.fromServer === undefined || (isText(f.fromServer?.at) && !!f.fromServer.figures && typeof f.fromServer.figures === "object" && (f.fromServer.closing === undefined || isClosing(f.fromServer.closing))));
  // Loans kept by an older copy of the app do not know every figure yet.
  if (ok && f.fromServer) f.fromServer = { ...f.fromServer, figures: { noPenalty: false, ...f.fromServer.figures } };
  return ok ? f : null;
};

/** A closing date that meant "today" moves on with the calendar; a chosen date stays, and so does the date of the server's amount. */
export const freshen = (form: LoanForm, savedOn: string): LoanForm =>
  form.asOfDate === savedOn && !form.fromServer?.closing ? { ...form, asOfDate: today() } : form;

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
  return readLoans(read(LIST));
};
/** The loans that can be used out of anything that should be a list of them. */
const readLoans = (list: unknown): SavedLoan[] => {
  if (!Array.isArray(list)) return [];
  return list.flatMap((v): SavedLoan[] => {
    const form = readForm(v?.form);
    return form && isText(v.id) && isText(v.savedOn) ? [{ id: v.id, savedOn: v.savedOn, form }] : [];
  });
};
export const writeSavedLoans = (list: SavedLoan[]) => write(LIST, list.length ? list : null);

const BACKUP = "society-loan-backup";
export const backupFileName = () => `Society-loans-${today()}.json`;
export const backupText = (list: SavedLoan[]) =>
  JSON.stringify({ kind: BACKUP, version: 1, savedOn: today(), loans: list });
/** The loans in a backup file, or null when the file is something else or damaged. */
export const readBackup = (text: string): SavedLoan[] | null => {
  try {
    const v = JSON.parse(text.replace(/^\uFEFF/, ""));
    if (v?.kind !== BACKUP || v.version !== 1 || !Array.isArray(v.loans)) return null;
    const loans = readLoans(v.loans);
    // All or nothing: a loan is never left out without saying so.
    return loans.length === v.loans.length ? loans : null;
  } catch {
    return null;
  }
};

/** The figures that no longer match what the server sent. */
export const changedByHand = ({ fromServer, ...form }: LoanForm): Array<keyof LoanForm> =>
  fromServer
    ? (Object.keys(fromServer.figures) as Array<keyof typeof form>).filter(
        (k) => JSON.stringify(form[k]) !== JSON.stringify(fromServer.figures[k])
      )
    : [];

/** What can change without changing the closing amount the server gave. */
const BESIDE: Array<keyof LoanForm> = ["memberName", "memberNo", "loanNo", "rdBalance", "rdLocked", "shareBalance", "principalAdjustment", "interestAdjustment", "noPenalty"];
/** The server's closing amount, as long as the loan on screen is still the one it was given for. */
export const serverClosing = (form: LoanForm): ServerClosing | null =>
  form.fromServer?.closing && changedByHand(form).every((k) => BESIDE.includes(k)) ? form.fromServer.closing : null;

/** Removes the loans that were read from the server. Loans typed by hand stay. */
export const eraseServerLoans = () => {
  if (readDraft()?.form.fromServer) write(DRAFT, null);
  writeSavedLoans(readSavedLoans().filter((x) => !x.form.fromServer));
};

/** Removes every loan from this phone. */
export const eraseLoans = () => {
  for (const key of [DRAFT, LIST]) write(key, null);
};
