import { t } from "../i18n";
import type { Loan } from "../useLoan";
import { Problems } from "./controls";

/** Stands where the closing amount would be until the figures can be trusted. */
export const NotReady = ({ loan, onEdit }: { loan: Loan; onEdit: () => void }) => {
  const { missing, problems, blank } = loan;
  const wrong = problems.length > 0;
  return (
    <>
      <Problems items={problems} />
      <section className="card empty">
        <h2>{t(wrong ? "Correct the loan first" : blank ? "No loan entered yet" : "Almost there")}</h2>
        <p>
          {t(
            wrong
              ? "The closing amount appears once the figures fit together"
              : "To see the closing amount, enter:"
          )}
        </p>
        {!wrong && (
          <ul>
            {missing.map((item) => (
              <li key={item}>{t(item)}</li>
            ))}
          </ul>
        )}
      </section>
      <button type="button" className="button button-main press" onClick={onEdit}>
        {t(wrong ? "Correct the loan" : "Enter the loan")}
      </button>
    </>
  );
};
