import { longDate, t } from "../i18n";
import { Icon } from "../ui/Icon";
import { Line, Money, Section } from "../ui/controls";
import { NotReady } from "../ui/NotReady";
import type { Actions } from "../LoanApp";
import type { Loan } from "../useLoan";

export const StatementScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) =>
  loan.ready ? (
    <Statement loan={loan} actions={actions} />
  ) : (
    <NotReady loan={loan} onEdit={() => actions.go("loan")} />
  );

const Statement = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  const { form, calc, adjustment, hasBalances } = loan;
  const most = Math.max(calc.finalClosureAmount, calc.remainingEmiTotal, 1);
  const deducted = calc.totalDeductions > 0;

  return (
    <>
      <Section title={t("Final amount")} note={t("Closing on {date}", { date: longDate(form.asOfDate) })}>
        <div className="card lines">
          <Line label={t("Principal still owed")} value={<Money value={calc.grossClosurePrincipal} />} />
          <Line
            label={t("Interest to pay")}
            note={calc.totalPenalty > 0 ? t("Includes the penalty") : undefined}
            value={<Money value={calc.grossInterestPayable} />}
          />
          {deducted && (
            <>
              <Line label={t("Taken off the principal")} value={<>− <Money value={form.principalAdjustment} /></>} />
              <Line label={t("Taken off the interest")} value={<>− <Money value={form.interestAdjustment} /></>} />
              <Line label={t("Principal after deductions")} value={<Money value={calc.netClosurePrincipal} />} />
              <Line label={t("Interest after deductions")} value={<Money value={calc.netClosureInterest} />} />
            </>
          )}
          <Line strong label={t("Amount to close")} value={<Money value={calc.finalClosureAmount} />} />
          {hasBalances && (
            <>
              <Line label={t("Used from RD")} value={<>− <Money value={adjustment.fromRd} /></>} />
              <Line label={t("Used from shares")} value={<>− <Money value={adjustment.fromShare} /></>} />
              <Line strong label={t("Member pays")} value={<Money value={adjustment.payable} />} />
            </>
          )}
        </div>
        <div className="two">
          <button type="button" className="button button-main press" onClick={actions.share}>
            <Icon name="share" />
            {t(actions.sharing ? "Making PDF" : "Share PDF")}
          </button>
          <button type="button" className="button button-plain press" onClick={actions.copy}>
            <Icon name={actions.copied ? "check" : "copy"} />
            {t(actions.copied ? "Statement copied" : "Copy statement")}
          </button>
        </div>
      </Section>

      <Section title={t("Close now or keep paying")}>
        <div className="card compare">
          <Bar
            label={t("Close now")}
            lead
            share={calc.finalClosureAmount / most}
            principal={calc.netClosurePrincipal}
            interest={calc.netClosureInterest}
            total={calc.finalClosureAmount}
          />
          <Bar
            label={t("Pay every EMI")}
            share={calc.remainingEmiTotal / most}
            principal={calc.remainingPrincipal}
            interest={calc.remainingScheduledInterest}
            total={calc.remainingEmiTotal}
          />
          <p className="help">{t("The shorter lines at the end are interest")}</p>
        </div>
      </Section>

      <Section title={t("Instalments")}>
        <div className="card lines">
          <Line label={t("In total")} value={calc.n} />
          <Line label={t("Paid")} value={calc.paidCount} />
          <Line label={t("Unpaid")} value={calc.nrUnpaidCount} />
          <Line label={t("Still to come")} value={calc.futureCount} />
          <Line label={t("Monthly EMI")} value={<Money value={calc.constantEMI} />} />
        </div>
      </Section>

      <Section title={t("How the interest adds up")}>
        <div className="card lines">
          <Line
            label={t("Interest over the whole loan")}
            note={t("On the reducing balance")}
            value={<Money value={calc.totalRBInterest} />}
          />
          <Line
            label={t("Added for the payout slot")}
            note={calc.delayMonths === 1 ? t("1 month") : t("{n} months", { n: calc.delayMonths })}
            value={<Money value={calc.delayInterest} />}
          />
          <Line label={t("Interest in each EMI")} value={<Money value={calc.monthlyInterest} />} />
          <Line
            label={t("Average interest from here")}
            note={t("Per month, on the balance left")}
            value={<Money value={calc.avgRbInterest} />}
          />
          <Line
            label={t("Interest for closing early")}
            note={t("Average-principal (AP) interest")}
            value={<Money value={calc.apInterest} />}
          />
          <Line label={t("Interest on unpaid months")} value={<Money value={calc.nrInterest} />} />
          <Line label={t("Penalty on unpaid months")} value={<Money value={calc.totalPenalty} />} />
        </div>
      </Section>
    </>
  );
};

const Bar = ({
  label,
  share,
  principal,
  interest,
  total,
  lead = false,
}: {
  label: string;
  share: number;
  principal: number;
  interest: number;
  total: number;
  lead?: boolean;
}) => (
  <div className={`bar ${lead ? "bar-lead" : ""}`}>
    <div className="bar-head">
      <span>{label}</span>
      <Money value={total} />
    </div>
    <div className="bar-track" style={{ width: `${Math.max(2, share * 100)}%` }}>
      <span style={{ flexGrow: principal }} />
      <span style={{ flexGrow: interest }} />
    </div>
  </div>
);
