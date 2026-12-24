import { View } from "react-native";
import { BalancesChart } from "../charts/BalancesChart";
import { BalanceChart, InterestChart, WaitChart } from "../charts/LoanCharts";
import { PART_COLOR, PART_LABEL, Swatch } from "../charts/parts";
import { StepsChart } from "../charts/StepsChart";
import { t } from "../i18n";
import type { Actions } from "../LoanApp";
import { Card, Section } from "../ui/controls";
import { NotReady } from "../ui/NotReady";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import type { Loan } from "../useLoan";

/** The calculation in pictures, in the order the questions come up. */
export const ChartsScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  if (!loan.ready) return <NotReady loan={loan} onEdit={() => actions.go("loan")} />;
  const { form, calc } = loan;
  /** This phone's own month by month working fits the amount shown. */
  const own = loan.source !== "server";
  const most = Math.max(calc.finalClosureAmount, calc.remainingEmiTotal, 1);

  return (
    <>
      <Spot id="charts">
      <Section title={t("How the amount is worked out")} note={t("Each bar starts where the one above it ends")}>
        <Card>
          <StepsChart result={loan} />
        </Card>
      </Section>
      </Spot>

      {loan.hasBalances && (
        <Section title={t("How RD and shares are used")} note={t("RD is used first, then shares. ₹1,000 stays in each")}>
          <Card>
            <BalancesChart form={form} result={loan} />
          </Card>
        </Section>
      )}

      {own && calc.futureCount > 0 && (
        <Section
          title={t("Why closing early adds interest")}
          note={t(
            "Every EMI takes the same interest, but the real interest is higher at the start. Closing early settles the difference."
          )}
        >
          <Card>
            <InterestChart form={form} calc={calc} />
          </Card>
        </Section>
      )}

      <Section title={t("Close now or keep paying")}>
        <Card style={{ gap: 14 }}>
          <Bar
            label={t("Close now")}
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
          <View style={{ flexDirection: "row", gap: 16 }}>
            {(["principal", "interest"] as const).map((part) => (
              <View key={part} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Swatch color={PART_COLOR[part]} />
                <T size={12} color="muted">
                  {t(part === "interest" && calc.totalPenalty > 0 ? "Interest and penalty" : PART_LABEL[part])}
                </T>
              </View>
            ))}
          </View>
        </Card>
      </Section>

      {own && calc.futureCount > 1 && (
        <Section title={t("The cost of waiting")} note={t("Slide along the bars to compare dates")}>
          <Card>
            <WaitChart form={form} calc={calc} />
          </Card>
        </Section>
      )}

      {own ? (
        <Section title={t("How the loan goes down")} note={t("Slide along the chart to see any month")}>
          <Card>
            <BalanceChart form={form} calc={calc} />
          </Card>
        </Section>
      ) : (
        <Card>
          <T size={13} color="muted" center>
            {t("The desktop worked this amount out. Its month by month working is in Loan Early Closure on the desktop")}
          </T>
        </Card>
      )}
    </>
  );
};

const Bar = ({
  label,
  share,
  principal,
  interest,
  total,
}: {
  label: string;
  share: number;
  principal: number;
  interest: number;
  total: number;
}) => {
  const c = useColors();
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <T color="muted">{label}</T>
        <Money value={total} weight={600} />
      </View>
      <View
        aria-hidden
        style={{ flexDirection: "row", gap: 2, height: 14, marginTop: 6, width: `${Math.max(2, share * 100)}%` }}
      >
        <View style={{ flex: principal, borderRadius: 4, backgroundColor: c.ink }} />
        <View style={{ flex: interest, borderRadius: 4, backgroundColor: c.faint }} />
      </View>
    </View>
  );
};
