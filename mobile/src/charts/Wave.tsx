import { View } from "react-native";
import { t } from "../i18n";
import { Enter } from "../ui/motion";
import { T } from "../ui/Text";
import { useColors } from "../ui/theme";

/** The most marks that stay separate lines on a small phone. */
const MOST = 72;

/**
 * The whole loan as tick marks, one per instalment (or an even group of them on
 * long loans). A mark is as tall as the principal still owed at that point.
 */
export const Wave = ({ paid, unpaid, left }: { paid: number; unpaid: number; left: number }) => {
  const c = useColors();
  const total = Math.max(1, paid + unpaid + left);
  const count = Math.min(MOST, total);
  const due = paid + unpaid;
  const now = (due / total) * 100;

  return (
    <View>
      <View
        accessible
        role="img"
        aria-label={t("{paid} instalments paid, {unpaid} unpaid, {left} left", { paid, unpaid, left })}
        style={{ height: 56, marginTop: 34 }}
      >
        <Enter
          kind="swell"
          style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
        >
        {Array.from({ length: count }, (_, k) => {
          const from = (k * total) / count;
          const to = ((k + 1) * total) / count;
          const color =
            unpaid > 0 && from < due && to > paid ? c.red : to <= paid + 0.001 ? c.ink : c.tick;
          return (
            <View
              key={k}
              style={{
                width: 2,
                borderRadius: 1,
                height: `${Math.max(5, (1 - from / total) * 100)}%`,
                backgroundColor: color,
              }}
            />
          );
        })}
        </Enter>
        <View
          style={{ position: "absolute", top: -8, bottom: -6, left: `${now}%`, width: 2, marginLeft: -1, backgroundColor: c.red }}
        />
        <View
          style={{
            position: "absolute",
            bottom: -11,
            left: `${now}%`,
            width: 8,
            height: 8,
            marginLeft: -4,
            borderRadius: 4,
            borderWidth: 2,
            borderColor: c.red,
            backgroundColor: c.card,
          }}
        />
        <View
          style={{
            position: "absolute",
            top: -28,
            // Kept inside the card when today is close to either end.
            left: `${Math.min(92, Math.max(8, now))}%`,
            width: 48,
            marginLeft: -24,
            borderRadius: 10,
            paddingVertical: 2,
            backgroundColor: c.red,
          }}
        >
          <T size={11} weight={600} color="onRed" center maxFontSizeMultiplier={1.2}>
            {t("Now")}
          </T>
        </View>
      </View>
      <View aria-hidden style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 16 }}>
        <T size={12} color="muted">
          {t("{n} paid", { n: paid })}
        </T>
        {unpaid > 0 && (
          <T size={12} weight={600} color="redText">
            {t("{n} unpaid", { n: unpaid })}
          </T>
        )}
        <T size={12} color="muted">
          {t("{n} left", { n: left })}
        </T>
      </View>
    </View>
  );
};
