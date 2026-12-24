import { View } from "react-native";
import type { Evaluation } from "../closing";
import { amountSteps, type Step } from "../explain";
import { t } from "../i18n";
import { money } from "../loanEngine";
import { Enter } from "../ui/motion";
import { Money, T } from "../ui/Text";
import { useColors, type Colors } from "../ui/theme";

const LABEL: Record<Step["id"], string> = {
  principal: "Principal still owed",
  early: "Interest for closing early",
  unpaid: "Interest on unpaid months",
  penalty: "Penalty on unpaid months",
  off: "Taken off",
  rounding: "Rounding",
  close: "Amount to close",
  rd: "Used from RD",
  share: "Used from shares",
  pays: "Member pays",
};
const COLOR: Partial<Record<Step["id"], keyof Colors>> = {
  early: "faint",
  unpaid: "faint",
  penalty: "red",
  off: "tick",
  rd: "tick",
  share: "tick",
  rounding: "tick",
};

/** The sum from top to bottom. Every bar begins where the last one ended. */
export const StepsChart = ({ result }: { result: Evaluation }) => {
  const c = useColors();
  const { calc } = result;
  const steps = amountSteps(result);
  const most = Math.max(1, ...steps.map((s) => Math.max(s.from, s.from + s.value)));
  const note = (id: Step["id"]) => {
    if (id === "early")
      return t("{amount} a month for {n} months", { amount: money(calc.monthlyInterestDiff), n: calc.futureCount });
    if (id === "unpaid" && Math.abs(calc.nrUnpaidCount * calc.monthlyInterest - calc.nrInterest) < 0.005)
      return t("{n} × {amount} interest in each EMI", {
        n: calc.nrUnpaidCount,
        amount: money(calc.monthlyInterest).replace(".00", ""),
      });
    return "";
  };

  return (
    <View style={{ gap: 12 }}>
      {steps.map((step, i) => {
        const left = Math.max(0, Math.min(step.from, step.from + step.value));
        return (
          <View
            key={step.id}
            style={
              step.total && { paddingTop: 12, borderTopWidth: 1, borderTopColor: c.well }
            }
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <T weight={step.total ? 600 : 400} style={{ flex: 1 }}>
                {t(LABEL[step.id])}
              </T>
              <T weight={step.total ? 600 : 500}>
                {step.total || step.id === "principal" ? "" : step.value < 0 ? "− " : "+ "}
                <Money
                  value={Math.abs(step.value)}
                  size={step.total ? 17 : 14}
                  weight={step.total ? 600 : 500}
                />
              </T>
            </View>
            {!!note(step.id) && (
              <T size={12} color="muted">
                {note(step.id)}
              </T>
            )}
            <View aria-hidden style={{ height: 8, marginTop: 6, borderRadius: 4, overflow: "hidden", backgroundColor: c.well }}>
              <Enter
                kind="side"
                order={i}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  // Leaves room for the thinnest bar at the far end.
                  left: `${Math.min(99, (left / most) * 100)}%`,
                  width: `${(Math.abs(step.value) / most) * 100}%`,
                  minWidth: 3,
                  borderRadius: 4,
                  backgroundColor: c[COLOR[step.id] ?? "ink"],
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
};
