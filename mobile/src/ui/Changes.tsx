import { useMemo } from "react";
import { View } from "react-native";
import { compare, type Comparison } from "../closing";
import { longDate, t } from "../i18n";
import { money } from "../loanEngine";
import type { Loan } from "../useLoan";
import { Card, Line, Segmented, TextButton } from "./controls";
import { Fresh } from "./motion";
import { Money, T } from "./Text";

/** Shows the closing amount as if the penalty was not charged, and back. */
export const PenaltyChoice = ({ loan }: { loan: Loan }) => {
  const { form, calc, penaltyRemoved, update } = loan;
  if (!form.noPenalty && !calc.totalPenalty) return null;
  return (
    <Segmented<"charge" | "remove">
      label={t("Penalty")}
      help={t(form.noPenalty ? "{amount} is taken out" : "{amount} is included", { amount: money(form.noPenalty ? penaltyRemoved : calc.totalPenalty) })}
      value={form.noPenalty ? "remove" : "charge"}
      onChange={(x) => update({ noPenalty: x === "remove" })}
      options={[
        { value: "charge", label: t("Charge") },
        { value: "remove", label: t("Remove") },
      ]}
    />
  );
};

/** Such as "₹300.00 less". */
export const differenceText = ({ before, now }: Comparison) =>
  t(now < before ? "{amount} less" : "{amount} more", { amount: money(Math.abs(before - now)) });

/** The closing amount before and after what was tried, side by side. */
export const Changes = ({ loan }: { loan: Loan }) => {
  const { form, update } = loan;
  const x = useMemo(() => compare(form), [form]);
  if (!x) return null;
  return (
    <Card style={{ paddingVertical: 8 }}>
      <Line label={t("Before the changes")} value={<Money value={x.before} />} />
      <Line
        strong
        label={t("With the changes")}
        value={
          <Fresh value={x.now}>
            <Money testID="changed" value={x.now} size={17} weight={600} />
          </Fresh>
        }
      />
      <T size={13} weight={600} aria-live="polite">
        {differenceText(x)}
      </T>
      {x.desktop && (
        <T size={12} color="muted">
          {t("This phone worked out both. For the loan without changes, the desktop gives {amount} on {date}", {
            amount: money(x.desktop.amount),
            date: longDate(x.desktop.date),
          })}
        </T>
      )}
      {/* A loan from the server has its own way back, beside where it came from. */}
      {!form.fromServer && (
        <View style={{ alignItems: "flex-start" }}>
          <TextButton label={t("Undo the changes")} onPress={() => update(x.back)} />
        </View>
      )}
    </Card>
  );
};
