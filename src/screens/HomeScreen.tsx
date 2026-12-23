import { useMemo } from "react";
import { closeLater } from "../closing";
import { longDate, t } from "../i18n";
import { Money, Section } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { NotReady } from "../ui/NotReady";
import { Wave } from "../ui/Wave";
import type { Actions } from "../LoanApp";
import type { Loan } from "../useLoan";
import { SavedRow } from "./SavedScreen";

/** The answer, what to do with it, and what it is made of. */
export const HomeScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => (
  <>
    {loan.ready ? (
      <Dashboard loan={loan} actions={actions} />
    ) : (
      <NotReady loan={loan} onEdit={() => actions.go("loan")} />
    )}
    {loan.saved.length > 0 && (
      <Section
        title={t("Saved loans")}
        action={
          <button type="button" className="text-button" onClick={() => actions.go("saved")}>
            {t("See all {n}", { n: loan.saved.length })}
          </button>
        }
      >
        <div className="card rows">
          {loan.saved.slice(0, 3).map((x) => (
            <SavedRow key={x.id} saved={x} onOpen={() => actions.open(x)} />
          ))}
        </div>
      </Section>
    )}
  </>
);

const Dashboard = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  const { form, calc, adjustment, hasBalances } = loan;
  const later = useMemo(() => closeLater(form), [form]);
  const penalty = calc.totalPenalty > 0;

  return (
    <>
      <section className="card answer">
        <p>{t("Amount to close")}</p>
        <p className="answer-amount" aria-live="polite">
          <Money value={calc.finalClosureAmount} />
        </p>
        {calc.interestSaved > 0 && (
          <p>
            <Money value={calc.interestSaved} /> {t("less than paying every EMI")}
          </p>
        )}
        {hasBalances && (
          <div className="answer-pays">
            <span>{t("Member pays after RD and shares")}</span>
            <Money value={adjustment.payable} />
          </div>
        )}
      </section>

      <div className="quick">
        <Quick
          icon="share"
          label={actions.sharing ? "Making PDF" : "Share PDF"}
          onClick={actions.share}
          main
        />
        <Quick icon={actions.copied ? "check" : "copy"} label={actions.copied ? "Copied" : "Copy"} onClick={actions.copy} />
        <Quick
          icon={loan.inList ? "check" : "saved"}
          label={loan.inList ? "Saved" : loan.fromList ? "Update" : "Save"}
          onClick={actions.save}
          disabled={loan.inList}
        />
        <Quick icon="plus" label="New loan" onClick={actions.startNew} />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>{t("Instalments")}</h2>
          <span>{t("{paid} of {n} paid", { paid: calc.paidCount, n: calc.n })}</span>
        </div>
        <Wave paid={calc.paidCount} unpaid={calc.nrUnpaidCount} left={calc.futureCount} />
      </section>

      <section className="tiles">
        <Tile label="Principal" value={calc.netClosurePrincipal} onClick={() => actions.go("loan")} />
        <Tile
          label={penalty ? "Interest and penalty" : "Interest"}
          value={calc.netClosureInterest}
          onClick={() => actions.go("statement")}
        />
        <Tile label="Monthly EMI" value={calc.constantEMI} onClick={() => actions.go("loan")} />
        <Tile
          label={calc.nrUnpaidCount ? "Unpaid months" : "No unpaid months"}
          value={calc.nrCombinedTotal}
          alert={calc.nrUnpaidCount > 0}
          onClick={() => actions.go("months")}
        />
      </section>

      {later.length > 1 && (
        <Section title={t("What if you close later?")} note={t("If every EMI until then is paid on time")}>
          <div className="card">
            <table className="later">
              <thead>
                <tr>
                  <th scope="col">{t("Closing date")}</th>
                  <th scope="col">{t("To close")}</th>
                  <th scope="col">{t("Extra cost")}</th>
                </tr>
              </thead>
              <tbody>
                {later.map((x) => (
                  <tr key={x.months}>
                    <th scope="row">{longDate(x.date)}</th>
                    <td>
                      <Money value={x.amount} />
                    </td>
                    <td>{x.months === 0 ? "–" : <Money value={x.extra} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="help">{t("Extra cost counts the EMIs paid until then and the closing amount")}</p>
          </div>
        </Section>
      )}
    </>
  );
};

const Quick = ({
  icon,
  label,
  onClick,
  main = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  main?: boolean;
  disabled?: boolean;
}) => (
  <button type="button" className={`press ${main ? "quick-main" : ""}`} onClick={onClick} disabled={disabled}>
    <span>
      <Icon name={icon} />
    </span>
    {t(label)}
  </button>
);

const Tile = ({
  label,
  value,
  onClick,
  alert = false,
}: {
  label: string;
  value: number;
  onClick: () => void;
  alert?: boolean;
}) => (
  <button type="button" className={`card tile press ${alert ? "tile-alert" : ""}`} onClick={onClick}>
    <span>{t(label)}</span>
    <Money value={value} />
  </button>
);
