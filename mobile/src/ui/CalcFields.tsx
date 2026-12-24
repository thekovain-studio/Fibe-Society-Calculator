import { View } from "react-native";
import { yearText, type Field, type Movement, type RdState } from "../calc/kit";
import { firstOf } from "../calc/maths";
import { monthName, monthYear, t } from "../i18n";
import { today } from "../loanForm";
import { Button, FieldLabel, fieldStyle, Help, NumberField, Press, Round, Segmented } from "./controls";
import { DateField } from "./DateField";
import { T } from "./Text";
import { useColors } from "./theme";

const Stepper = ({ label, help, text, onStep }: { label: string; help?: string; text: string; onStep: (by: number) => void }) => (
  <View style={fieldStyle(true)}>
    <FieldLabel>{label}</FieldLabel>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Round icon="back" label={`${label}, ${t("Earlier")}`} onPress={() => onStep(-1)} />
      <T size={15} weight={600} aria-live="polite">
        {text}
      </T>
      <Round icon="next" label={`${label}, ${t("Later")}`} onPress={() => onStep(1)} />
    </View>
    <Help>{help}</Help>
  </View>
);

const STATES = { ON: "On time", LATE: "Late", NOT: "Not paid" };
const NEXT = { ON: "LATE", LATE: "NOT", NOT: "ON" } as const;

/** April to March. Each tap goes from on time to late to not paid. */
const RdMonths = ({ april, value, onChange }: { april: number; value: RdState[]; onChange: (value: RdState[]) => void }) => {
  const c = useColors();
  const set = (at: number, patch: Partial<RdState>) => onChange(value.map((m, i) => (i === at ? { ...m, ...patch } : m)));
  return (
    <View style={[fieldStyle(true), { gap: 14 }]}>
      <View style={{ gap: 6 }}>
        {[0, 4, 8].map((from) => (
          <View key={from} style={{ flexDirection: "row", gap: 6 }}>
            {value.slice(from, from + 4).map(({ state }, k) => {
              const i = from + k;
              const off = state !== "ON";
              return (
                <Press
                  kind="tick"
                  key={i}
                  aria-label={`${monthYear(april + i)}, ${t(STATES[state])}`}
                  onPress={() => set(i, { state: NEXT[state] })}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: state === "NOT" ? c.red : off ? c.ink : "transparent",
                    backgroundColor: c.raised,
                    boxShadow: off ? undefined : c.lift,
                  }}
                >
                  <T weight={off ? 600 : 500} color={state === "NOT" ? "redText" : "ink"}>
                    {monthName((april + i) % 12)}
                  </T>
                  <T size={11} color={state === "NOT" ? "redText" : "muted"} center>
                    {t(STATES[state])}
                  </T>
                </Press>
              );
            })}
          </View>
        ))}
      </View>
      {value.map(
        ({ state, paidOn }, i) =>
          state === "LATE" && (
            <DateField
              key={i}
              label={t("{month} was paid on", { month: monthYear(april + i) })}
              value={paidOn}
              onChange={(next) => set(i, { paidOn: next })}
            />
          )
      )}
    </View>
  );
};

const Movements = ({
  field,
  first,
  value,
  onChange,
}: {
  field: Extract<Field, { kind: "movements" }>;
  /** Date for the first one. */
  first: string;
  value: Movement[];
  onChange: (value: Movement[]) => void;
}) => {
  const c = useColors();
  const set = (at: number, patch: Partial<Movement>) => onChange(value.map((m, i) => (i === at ? { ...m, ...patch } : m)));
  return (
    <View style={[fieldStyle(true), { gap: 14 }]}>
      {value.map((m, i) => (
        <View
          key={i}
          style={[
            { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: c.well },
          ]}
        >
          <Segmented
            label={`${i + 1}. ${t(field.label)}`}
            options={field.options.map((o) => ({ ...o, label: t(o.label) }))}
            value={m.type}
            onChange={(type) => set(i, { type })}
          />
          <NumberField label={t("Amount")} value={m.amount} onChange={(amount) => set(i, { amount })} />
          <View style={{ alignSelf: "flex-end" }}>
            <Round icon="trash" label={t("Remove number {n}", { n: i + 1 })} onPress={() => onChange(value.filter((_, k) => k !== i))} />
          </View>
          <DateField label={t("Date")} value={m.date} onChange={(date) => set(i, { date })} />
        </View>
      ))}
      <View style={{ flexDirection: "row" }}>
        <Button
          icon="plus"
          label={t(field.add)}
          onPress={() =>
            onChange([...value, { type: field.options[0].value, amount: 0, date: value[value.length - 1]?.date ?? first }])
          }
        />
      </View>
    </View>
  );
};

/** Draws any field of a calculator. */
export const CalcField = ({
  field,
  values,
  onChange,
}: {
  field: Field;
  values: Record<string, unknown>;
  onChange: (value: unknown) => void;
}) => {
  const label = t(field.label);
  const help = field.help && t(field.help);
  const value = values[field.key] as never;
  const common = { label, help, value, onChange, wide: field.wide };
  switch (field.kind) {
    case "amount":
      return <NumberField {...common} />;
    case "percent":
      return <NumberField {...common} max={field.max} after={t(field.yearly ? "% a year" : "%")} />;
    case "count":
      return <NumberField {...common} whole max={field.max} after={field.suffix ? t(field.suffix) : ""} />;
    case "date":
      return <DateField {...common} />;
    case "choice":
      return <Segmented {...common} options={field.options.map((o) => ({ ...o, label: t(o.label) }))} />;
    case "month":
      return <Stepper label={label} help={help} text={monthYear(value)} onStep={(by) => onChange(value + by)} />;
    case "year":
      return <Stepper label={label} help={help} text={yearText(value)} onStep={(by) => onChange(value + by)} />;
    case "rdMonths":
      return <RdMonths april={Number(values.year) * 12 + 3} value={value} onChange={onChange} />;
    case "movements": {
      const from = values.year === undefined ? String(values.from) : firstOf(Number(values.year) * 12 + 3);
      const usual = today() >= from ? today() : from;
      const past = values.year !== undefined && usual >= firstOf(Number(values.year) * 12 + 15);
      const outside = typeof values.to === "string" && usual > values.to;
      return <Movements field={field} first={past || outside ? from : usual} value={value} onChange={onChange} />;
    }
    case "balances": {
      const list = value as number[];
      return (
        <View style={[fieldStyle(true), { flexDirection: "row", flexWrap: "wrap", gap: 12 }]}>
          {list.map((balance, i) => (
            <NumberField
              key={i}
              label={t("End of {month}", { month: monthName((i + 3) % 12) })}
              value={balance}
              onChange={(next) => onChange(list.map((x, k) => (k === i ? next : x)))}
            />
          ))}
        </View>
      );
    }
  }
};
