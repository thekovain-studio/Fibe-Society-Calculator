import { View } from "react-native";
import { longDate, t } from "../i18n";
import type { Actions } from "../LoanApp";
import { Button, Card, Line, Section } from "../ui/controls";
import { NotReady } from "../ui/NotReady";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import type { Loan } from "../useLoan";

const Less = ({ value }: { value: number }) => (
  <T weight={500}>
    − <Money value={value} />
  </T>
);
const Total = ({ value }: { value: number }) => <Money testID="total" value={value} size={17} weight={600} />;

export const StatementScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  if (!loan.ready) return <NotReady loan={loan} onEdit={() => actions.go("loan")} />;
  const { form, calc, adjustment, hasBalances } = loan;
  const own = loan.source !== "server";

  return (
    <>
      <Spot id="statement">
      <Section title={t("Final amount")} note={t("Closing on {date}", { date: longDate(form.asOfDate) })}>
        <Card style={{ paddingVertical: 8 }}>
          <Line label={t("Principal still owed")} value={<Money value={calc.grossClosurePrincipal} />} />
          <Line
            label={t("Interest to pay")}
            note={calc.totalPenalty > 0 ? t("Includes the penalty") : undefined}
            value={<Money value={calc.grossInterestPayable} />}
          />
          {loan.penaltyRemoved > 0 && <Line label={t("Penalty not charged")} value={<Money value={loan.penaltyRemoved} />} />}
          {calc.totalDeductions > 0 && (
            <>
              <Line label={t("Taken off the principal")} value={<Less value={form.principalAdjustment} />} />
              <Line label={t("Taken off the interest")} value={<Less value={form.interestAdjustment} />} />
              <Line label={t("Principal after deductions")} value={<Money value={calc.netClosurePrincipal} />} />
              <Line label={t("Interest after deductions")} value={<Money value={calc.netClosureInterest} />} />
            </>
          )}
          <Line strong label={t("Amount to close")} value={<Total value={calc.finalClosureAmount} />} />
          {hasBalances && (
            <>
              <Line label={t("Used from RD")} value={<Less value={adjustment.fromRd} />} />
              <Line label={t("Used from shares")} value={<Less value={adjustment.fromShare} />} />
              <Line strong label={t("Member pays")} value={<Total value={adjustment.payable} />} />
            </>
          )}
        </Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button
            kind="main"
            icon="share"
            label={t(actions.sharing ? "Making PDF" : "Share PDF")}
            onPress={actions.share}
          />
          <Button
            icon={actions.copied ? "check" : "copy"}
            label={t(actions.copied ? "Statement copied" : "Copy statement")}
            onPress={actions.copy}
          />
        </View>
      </Section>
      </Spot>

      <Section title={t("Instalments")}>
        <Card style={{ paddingVertical: 8 }}>
          <Line label={t("In total")} value={String(calc.n)} />
          <Line label={t("Paid")} value={String(calc.paidCount)} />
          <Line label={t("Unpaid")} value={String(calc.nrUnpaidCount)} />
          <Line label={t("Still to come")} value={String(calc.futureCount)} />
          <Line label={t("Monthly EMI")} value={<Money value={calc.constantEMI} />} />
        </Card>
      </Section>

      <Section title={t("How the interest adds up")}>
        <Card style={{ paddingVertical: 8 }}>
          {own && (
            <>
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
            </>
          )}
          <Line label={t("Interest in each EMI")} value={<Money value={calc.monthlyInterest} />} />
          {own && (
            <Line
              label={t("Average interest from here")}
              note={t("Per month, on the balance left")}
              value={<Money value={calc.avgRbInterest} />}
            />
          )}
          <Line
            label={t("Interest for closing early")}
            note={t("Average-principal (AP) interest")}
            value={<Money value={calc.apInterest} />}
          />
          <Line label={t("Interest on unpaid months")} value={<Money value={calc.nrInterest} />} />
          <Line label={t("Penalty on unpaid months")} value={<Money value={calc.totalPenalty} />} />
        </Card>
      </Section>
    </>
  );
};
