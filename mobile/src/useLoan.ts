import { useEffect, useMemo, useState } from "react";
import { evaluate } from "./closing";
import {
  emptyForm,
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

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function useLoan() {
  const [doc, setDoc] = useState<LoanDoc>(() => readDraft() ?? { id: null, form: emptyForm() });
  const [saved, setSaved] = useState<SavedLoan[]>(readSavedLoans);
  const { form } = doc;
  const result = useMemo(() => evaluate(form), [form]);

  const named = !!(form.memberName || form.memberNo || form.loanNo);
  const untouched = result.blank && !named && form.unpaidMonths.length === 0;
  useEffect(() => {
    writeDraft(untouched ? null : doc);
  }, [doc, untouched]);

  const original = saved.find((x) => x.id === doc.id);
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
  };
}

export type Loan = ReturnType<typeof useLoan>;
