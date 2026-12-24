import { useMemo } from "react";
import { View } from "react-native";
import type { Chart } from "../calc/kit";
import { shareMarks } from "../explain";
import { money } from "../loanEngine";
import { Card, Section } from "../ui/controls";
import { Enter } from "../ui/motion";
import { Money, T } from "../ui/Text";
import { useColors } from "../ui/theme";
import { spreadMonths } from "./LoanCharts";
import { Figure, Readout, Swatch } from "./parts";
import { TickBars } from "./TickBars";
import { useScrub } from "./useScrub";

type Of<K> = Extract<Chart, { kind: K }>;

/** One row of tick marks, shared out between the parts. */
const Split = ({ parts }: Of<"split">) => {
  const c = useColors();
  const shown = parts.filter((p) => p.value > 0);
  const marks = shareMarks(shown.map((p) => p.value), 60).flatMap((n, i) => Array<number>(n).fill(i));
  return (
    <>
      <Enter
        kind="swell"
        style={{ height: 44, flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}
      >
        {marks.map((part, i) => (
          <View key={i} style={{ width: 2.5, height: "100%", borderRadius: 1.25, backgroundColor: c[shown[part].color] }} />
        ))}
      </Enter>
      {shown.map((p) => (
        <View key={p.label} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 }}>
          <Swatch color={p.color} />
          <T color="muted" style={{ flex: 1 }}>
            {p.label}
          </T>
          <Money value={p.value} />
        </View>
      ))}
    </>
  );
};

const Bars = ({ name, items, start = 0 }: Of<"bars">) => {
  // Long loans are drawn as an even spread of their months.
  const shown = useMemo(() => spreadMonths(items.length).map((n) => items[n - 1]), [items]);
  const scrub = useScrub(shown.length, start);
  const chosen = shown[scrub.at];
  const most = Math.max(1, ...items.map((x) => x.value));
  return (
    <>
      <Readout title={chosen.label}>
        <Figure label={name} value={chosen.value} />
      </Readout>
      <TickBars
        scrub={scrub}
        label={name}
        valueText={`${chosen.label}, ${money(chosen.value)}`}
        bars={shown.map((x, i) => ({ height: x.value / most, color: i === scrub.at ? "ink" : "faint" }))}
        ends={[items[0].label.split(",")[0], items[items.length - 1].label.split(",")[0]]}
      />
    </>
  );
};

const Meters = ({ items }: Of<"meters">) => {
  const c = useColors();
  return (
    <View style={{ gap: 14 }}>
      {items.map((x) => (
        <View key={x.label} style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <T color="muted" style={{ flexShrink: 1 }}>
              {x.label}
            </T>
            <T weight={600} color={x.alert ? "redText" : "ink"}>
              {x.text}
            </T>
          </View>
          <View aria-hidden style={{ height: 6, borderRadius: 3, backgroundColor: c.tick, overflow: "hidden" }}>
            <View
              style={{
                height: 6,
                borderRadius: 3,
                width: `${Math.min(1, x.of > 0 ? x.value / x.of : 1) * 100}%`,
                backgroundColor: x.alert ? c.red : c.ink,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
};

export const CalcChart = ({ chart }: { chart: Chart }) => (
  <Section title={chart.title} note={chart.kind === "split" ? undefined : chart.note}>
    <Card>
      {chart.kind === "split" ? <Split {...chart} /> : chart.kind === "bars" ? <Bars {...chart} /> : <Meters {...chart} />}
    </Card>
  </Section>
);
