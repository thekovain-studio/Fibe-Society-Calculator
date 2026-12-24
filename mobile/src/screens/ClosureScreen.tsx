import { useMemo } from "react";
import { View } from "react-native";
import { AmountPie } from "../charts/AmountPie";
import { Wave } from "../charts/Wave";
import { closeLater } from "../closing";
import { longDate, t } from "../i18n";
import type { Actions } from "../LoanApp";
import { Changes } from "../ui/Changes";
import { Card, Press, Section, TextButton } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { FromServer } from "../ui/FromServer";
import { Fresh } from "../ui/motion";
import { NotReady } from "../ui/NotReady";
import { Row } from "../ui/Table";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import type { Loan } from "../useLoan";

/** The closing amount, what to do with it, and what it is made of. */
export const ClosureScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => (
  <>
    <FromServer form={loan.form} onUndo={loan.update} />
    <Changes loan={loan} />
    {loan.ready ? <Dashboard loan={loan} actions={actions} /> : <NotReady loan={loan} onEdit={() => actions.go("loan")} />}
  </>
);

const Dashboard = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  const c = useColors();
  const { form, calc, adjustment, hasBalances } = loan;
  // Only when this phone works the loan out the same way as the desktop.
  const later = useMemo(() => (loan.source === "server" ? [] : closeLater(form)), [form, loan.source]);

  return (
    <>
      <Spot id="answer">
      <Card style={{ alignItems: "center", paddingVertical: 16 }}>
        <T color="muted">{t("Amount to close")}</T>
        <Fresh value={calc.finalClosureAmount}>
          <Money testID="answer" aria-live="polite" value={calc.finalClosureAmount} size={42} weight={600} />
        </Fresh>
        {calc.interestSaved > 0 && (
          <T color="muted" center>
            <Money value={calc.interestSaved} weight={600} /> {t("less than paying every EMI")}
          </T>
        )}
        {hasBalances && (
          <View
            style={{
              alignSelf: "stretch",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginTop: 12,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: c.well,
            }}
          >
            <T color="muted" style={{ flex: 1 }}>
              {t("Member pays after RD and shares")}
            </T>
            <Money value={adjustment.payable} size={17} weight={600} />
          </View>
        )}
      </Card>
      </Spot>

      <Spot id="quick" style={{ flexDirection: "row", gap: 8 }}>
        <Quick icon="share" label={actions.sharing ? "Making PDF" : "Share PDF"} onPress={actions.share} main />
        <Quick icon={actions.copied ? "check" : "copy"} label={actions.copied ? "Copied" : "Copy"} onPress={actions.copy} />
        <Quick
          icon={loan.inList ? "check" : "saved"}
          label={loan.inList ? "Saved" : loan.fromList ? "Update" : "Save"}
          onPress={actions.save}
          disabled={loan.inList}
        />
        <Quick icon="plus" label="New loan" onPress={actions.startNew} />
      </Spot>

      <Section
        title={t("What the amount is made of")}
        action={<TextButton label={t("See the working")} onPress={() => actions.go("charts")} />}
      >
        <Card>
          <AmountPie calc={calc} />
        </Card>
      </Section>

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <T color="muted">{t("Instalments")}</T>
          <T weight={500}>{t("{paid} of {n} paid", { paid: calc.paidCount, n: calc.n })}</T>
        </View>
        <Wave paid={calc.paidCount} unpaid={calc.nrUnpaidCount} left={calc.futureCount} />
      </Card>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Tile label="Monthly EMI" value={calc.constantEMI} onPress={() => actions.go("loan")} />
        <Tile
          label={calc.nrUnpaidCount ? "Unpaid months" : "No unpaid months"}
          value={calc.nrCombinedTotal}
          alert={calc.nrUnpaidCount > 0}
          onPress={() => actions.go("months")}
        />
      </View>

      {later.length > 1 && (
        <Section title={t("What if you close later?")} note={t("If every EMI until then is paid on time")}>
          <Card>
            <Row head cells={[t("Closing date"), t("To close"), t("Extra cost")]} />
            {later.map((x, i) => (
              <Row
                key={x.months}
                strong={i === 0}
                cells={[
                  longDate(x.date),
                  <Money key="a" value={x.amount} weight={i ? 500 : 600} />,
                  i === 0 ? "–" : <Money key="e" value={x.extra} />,
                ]}
              />
            ))}
            <T size={12} color="muted" style={{ marginTop: 8 }}>
              {t("Extra cost counts the EMIs paid until then and the closing amount")}
            </T>
          </Card>
        </Section>
      )}
    </>
  );
};

const Quick = ({
  icon,
  label,
  onPress,
  main,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  main?: boolean;
  disabled?: boolean;
}) => {
  const c = useColors();
  return (
    <Press aria-label={t(label)} disabled={disabled} onPress={onPress} style={{ flex: 1, alignItems: "center", gap: 4 }}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: main ? c.strong : c.raised,
          boxShadow: main ? undefined : c.lift,
        }}
      >
        <Icon name={icon} color={main ? c.onStrong : c.ink} />
      </View>
      <T size={12} weight={500} center>
        {t(label)}
      </T>
    </Press>
  );
};

const Tile = ({
  label,
  value,
  onPress,
  alert,
}: {
  label: string;
  value: number;
  onPress: () => void;
  alert?: boolean;
}) => (
  <Press onPress={onPress} style={{ flexGrow: 1, flexBasis: 136 }}>
    <Card style={{ gap: 2, paddingVertical: 12 }}>
      <T size={12} color={alert ? "redText" : "muted"} weight={alert ? 600 : 400}>
        {t(label)}
      </T>
      <Money value={value} size={17} weight={600} />
    </Card>
  </Press>
);
