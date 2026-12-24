import { useEffect, useMemo, useState } from "react";
import { readRules } from "./calc/rules";
import { evaluate } from "./closing";
import {
  emptyForm as blankForm,
  freshen,
  readDraft,
  readSavedLoans,
  today,
  writeDraft,
  writeSavedLoans,
  type LoanDoc,
  type LoanForm,
  type SavedLoan,
} from "./loanForm";

/** A new loan starts with the society's own rate and rounding. */
const emptyForm = (): LoanForm => {
  const { loans, rounding } = readRules();
  return { ...blankForm(), annualRate: loans.RLN.rate, roundingMode: rounding };
};

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function useLoan() {
  const [doc, setDoc] = useState<LoanDoc>(() => readDraft() ?? { id: null, form: emptyForm() });
  const [saved, setSaved] = useState<SavedLoan[]>(readSavedLoans);
  // While the tour runs, its example stands in for the loan. It is never stored.
  const [example, setExample] = useState<LoanForm | null>(null);
  const form = example ?? doc.form;
  const result = useMemo(() => evaluate(form), [form]);

  const named = !!(form.memberName || form.memberNo || form.loanNo);
  const untouched = result.blank && !named && form.unpaidMonths.length === 0;
  useEffect(() => {
    if (!example) writeDraft(untouched ? null : doc);
  }, [doc, example, untouched]);

  const original = example ? undefined : saved.find((x) => x.id === doc.id);
  const inList =
    !!original && JSON.stringify(freshen(original.form, original.savedOn)) === JSON.stringify(form);

  const setForm = (change: (form: LoanForm) => LoanForm) =>
    setDoc((d) => ({ ...d, form: change(d.form) }));

  /** Keeps the new list only if the phone could store it. */
  const keep = (list: SavedLoan[]): boolean => {
    if (!writeSavedLoans(list)) return false;
    setSaved(list);
    return true;
  };

  return {
    ...result,
    doc,
    form,
    saved,
    /** Nothing entered at all. */
    untouched,
    /** The loan on screen is in the list exactly as shown. */
    inList,
    /** The loan on screen came from the list. */
    fromList: !!original,
    showExample: setExample,

    update: (patch: Partial<LoanForm>) => setForm((f) => ({ ...f, ...patch })),
    toggleMonth: (key: string) =>
      setForm((f) => {
        if (!f.unpaidMonths.includes(key)) return { ...f, unpaidMonths: [...f.unpaidMonths, key] };
        const paidOverrides = { ...f.paidOverrides };
        delete paidOverrides[key];
        return { ...f, unpaidMonths: f.unpaidMonths.filter((m) => m !== key), paidOverrides };
      }),
    setPaid: (key: string, value: number) =>
      setForm((f) => ({
        ...f,
        paidOverrides: { ...f.paidOverrides, [key]: Math.max(0, value) },
      })),

    /** Shows a loan read from the server. */
    fill: (make: (blank: LoanForm) => LoanForm) => setDoc({ id: null, form: make(emptyForm()) }),
    /** After signing out: what came from the server goes, what was typed stays. */
    dropServerLoans: () => {
      setSaved((list) => list.filter((x) => !x.form.fromServer));
      setDoc((d) => (d.form.fromServer ? { id: null, form: emptyForm() } : d));
    },

    reset: () => setDoc({ id: null, form: emptyForm() }),
    restore: setDoc,
    open: (loan: SavedLoan) => setDoc({ id: loan.id, form: freshen(loan.form, loan.savedOn) }),
    /** Adds the loan to the list, or updates it there. Newest first. */
    save: (): boolean => {
      const id = original?.id ?? newId();
      const done = keep([{ id, savedOn: today(), form }, ...saved.filter((x) => x.id !== id)]);
      if (done) setDoc({ id, form });
      return done;
    },
    remove: (id: string) => keep(saved.filter((x) => x.id !== id)),
    putBack: keep,
    /** Adds loans from a backup. The ones already here stay as they are. Gives how many were new, or null if they did not fit. */
    addAll: (list: SavedLoan[]): number | null => {
      const here = readSavedLoans();
      const known = new Set(here.map((x) => x.id));
      const fresh = list.filter((x) => !known.has(x.id) && known.add(x.id));
      if (!fresh.length) return 0;
      const all = [...here, ...fresh].sort((a, b) => b.savedOn.localeCompare(a.savedOn));
      return keep(all) ? fresh.length : null;
    },
  };
}

export type Loan = ReturnType<typeof useLoan>;
