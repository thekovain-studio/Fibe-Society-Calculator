import { useState } from "react";
import { View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { shareMarks, splitAmount, type Part } from "../explain";
import { t } from "../i18n";
import { money, type CalculationResult } from "../loanEngine";
import { Touch } from "../ui/controls";
import { Enter } from "../ui/motion";
import { Money, T } from "../ui/Text";
import { useColors } from "../ui/theme";
import { PART_COLOR, PART_LABEL, Swatch } from "./parts";

const SIZE = 148;
const C = SIZE / 2;
const MARKS = 90;

const percent = (share: number) => {
  const p = share * 100;
  if (p < 0.1) return "< 0.1%";
  return `${p < 10 || p > 90 ? Number(p.toFixed(1)) : Math.round(p)}%`;
};

/** A pie drawn as the ticks of a dial, one slice for each part of the amount. */
export const AmountPie = ({ calc }: { calc: CalculationResult }) => {
  const c = useColors();
  const parts = splitAmount(calc);
  const [picked, setPicked] = useState<Part>("principal");
  const chosen = parts.find((x) => x.part === picked) ?? parts[0];
  if (!chosen) return null;

  const total = calc.finalClosureAmount;
  const owners = shareMarks(parts.map((x) => x.value), MARKS).flatMap((n, i) =>
    Array.from({ length: n }, () => parts[i].part)
  );
  const pickAt = (x: number, y: number) => {
    const turn = (Math.atan2(x - C, -(y - C)) / (Math.PI * 2) + 1) % 1;
    setPicked(owners[Math.floor(turn * MARKS)] ?? "principal");
  };

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 16 }}>
      <Touch
        kind="tick"
        accessible={false}
        onPress={(e) => pickAt(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        style={{ width: SIZE, height: SIZE }}
      >
        <Enter kind="turn">
        <Svg width={SIZE} height={SIZE} pointerEvents="none" aria-hidden>
          {owners.map((part, i) => {
            const a = ((i + 0.5) / MARKS) * Math.PI * 2;
            const outer = part === chosen.part ? C - 1 : C - 6;
            return (
              <Line
                key={i}
                x1={C + outer * Math.sin(a)}
                y1={C - outer * Math.cos(a)}
                x2={C + 50 * Math.sin(a)}
                y2={C - 50 * Math.cos(a)}
                stroke={c[PART_COLOR[part]]}
                strokeWidth={2.25}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>
        </Enter>
        <View
          pointerEvents="none"
          style={{ position: "absolute", inset: 30, alignItems: "center", justifyContent: "center" }}
        >
          <T size={20} weight={600} maxFontSizeMultiplier={1.2}>
            {percent(chosen.value / total)}
          </T>
          <T size={12} color="muted" maxFontSizeMultiplier={1.2}>
            {t(PART_LABEL[chosen.part])}
          </T>
        </View>
      </Touch>

      <View style={{ flexGrow: 1, flexBasis: 130 }}>
        {parts.map(({ part, value }) => (
          <Touch
            kind="tick"
            key={part}
            role="button"
            aria-label={t("{name}: {amount}, {share}", {
              name: t(PART_LABEL[part]),
              amount: money(value),
              share: percent(value / total),
            })}
            aria-selected={part === chosen.part}
            onPress={() => setPicked(part)}
            style={{
              minHeight: 48,
              justifyContent: "center",
              paddingHorizontal: 10,
              borderRadius: 14,
              backgroundColor: part === chosen.part ? c.raised : undefined,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Swatch color={PART_COLOR[part]} />
              <T size={12} color="muted">
                {t(PART_LABEL[part])}
              </T>
            </View>
            <Money value={value} size={15} weight={600} />
          </Touch>
        ))}
      </View>
    </View>
  );
};
