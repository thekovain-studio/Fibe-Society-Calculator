import { useMemo, useState } from "react";
import { evaluate } from "../closing";
import { longDate, t } from "../i18n";
import { freshen, type LoanForm, type SavedLoan } from "../loanForm";
import type { Actions } from "../LoanApp";
import { Money } from "../ui/controls";
import { Icon } from "../ui/Icon";
import type { Loan } from "../useLoan";

const nameOf = (form: LoanForm) =>
  form.memberName || (form.memberNo && `${t("Member")} ${form.memberNo}`) || form.loanNo || t("Loan without a name");

export const SavedRow = ({
  saved,
  onOpen,
  onRemove,
}: {
  saved: SavedLoan;
  onOpen: () => void;
  onRemove?: () => void;
}) => {
  const form = useMemo(() => freshen(saved.form, saved.savedOn), [saved]);
  const result = useMemo(() => evaluate(form), [form]);
  const name = nameOf(form);
  const details = [form.loanNo !== name && form.loanNo, longDate(form.asOfDate)].filter(Boolean).join(", ");
  return (
    <div className="saved-row">
      <button type="button" className="row" onClick={onOpen}>
        <span className="row-text">
          {name}
          <small>{details}</small>
        </span>
        <span className="row-value">
          {result.ready ? <Money value={result.calc.finalClosureAmount} /> : t("Not ready yet")}
        </span>
      </button>
      {onRemove && (
        <button type="button" className="icon-button press" aria-label={t("Delete {name}", { name })} onClick={onRemove}>
          <Icon name="trash" />
        </button>
      )}
    </div>
  );
};

export const SavedScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const shown = loan.saved.filter(({ form }) =>
    [form.memberName, form.memberNo, form.loanNo].some((x) => x.toLowerCase().includes(wanted))
  );
  const canSave = !loan.untouched && !loan.inList;

  return (
    <>
      {loan.saved.length > 0 && (
        <div className="field-box search">
          <Icon name="search" />
          <input
            type="search"
            aria-label={t("Search saved loans")}
            placeholder={t("Name, member or loan number")}
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {shown.length > 0 ? (
        <div className="card rows">
          {shown.map((x) => (
            <SavedRow key={x.id} saved={x} onOpen={() => actions.open(x)} onRemove={() => actions.remove(x)} />
          ))}
        </div>
      ) : (
        <section className="card empty">
          <h2>{t(loan.saved.length ? "No loan found" : "No saved loans yet")}</h2>
          <p>{t(loan.saved.length ? "Try a different name or number" : "Save a loan to find it here later")}</p>
        </section>
      )}

      <div className="two">
        {canSave && (
          <button type="button" className="button button-main press" onClick={actions.save}>
            {t(loan.fromList ? "Update this loan" : "Save this loan")}
          </button>
        )}
        <button
          type="button"
          className="button button-plain press"
          onClick={() => {
            actions.startNew();
            actions.go("loan");
          }}
        >
          <Icon name="plus" />
          {t("New loan")}
        </button>
      </div>
      <p className="help center">{t("Saved only on this phone")}</p>
    </>
  );
};
