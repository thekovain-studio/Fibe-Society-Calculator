import { View } from "react-native";
import type { Evaluation } from "../closing";
import { balanceUse, type BalancePart } from "../explain";
import { t } from "../i18n";
import type { LoanForm } from "../loanForm";
import { Money, T } from "../ui/Text";
import { useColors, type Colors } from "../ui/theme";
import { Swatch } from "./parts";

const LABEL: Record<BalancePart, string> = {
  used: "Used for this loan",
  held: "Held for other loans",
  kept: "Must stay in the account",
  left: "Left over",
};
const COLOR: Record<BalancePart, keyof Colors> = { used: "ink", held: "faint", kept: "tick", left: "well" };

/** Where the member's RD and shares go: what pays the loan, and why the rest does not. */
export const BalancesChart = ({ form, result }: { form: LoanForm; result: Evaluation }) => {
  const c = useColors();
  return (
    <View style={{ gap: 18 }}>
      {balanceUse(form, result.adjustment).map(({ id, total, parts }) => (
        <View key={id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <T weight={600}>{t(id === "rd" ? "RD balance" : "Share balance")}</T>
            <Money value={total} weight={600} />
          </View>
          <View aria-hidden style={{ flexDirection: "row", gap: 2, height: 12, marginVertical: 8 }}>
            {parts.map((x) => (
              <View
                key={x.part}
                style={{ flex: x.value / total, minWidth: 3, borderRadius: 4, backgroundColor: c[COLOR[x.part]] }}
              />
            ))}
          </View>
          {parts.map((x) => (
            <View key={x.part} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
              <Swatch color={COLOR[x.part]} />
              <T size={13} color="muted" style={{ flex: 1 }}>
                {t(LABEL[x.part])}
              </T>
              <Money value={x.value} size={13} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};
