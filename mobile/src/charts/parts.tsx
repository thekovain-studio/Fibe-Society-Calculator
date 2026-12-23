import type { ReactNode } from "react";
import { View } from "react-native";
import type { Part } from "../explain";
import { Money, T } from "../ui/Text";
import type { Colors } from "../ui/theme";
import { useColors } from "../ui/theme";

/** One colour for each part, the same in every chart. */
export const PART_COLOR: Record<Part, keyof Colors> = {
  principal: "ink",
  interest: "faint",
  penalty: "red",
};
export const PART_LABEL: Record<Part, string> = {
  principal: "Principal",
  interest: "Interest",
  penalty: "Penalty",
};

export const Swatch = ({ color, line }: { color: keyof Colors; line?: boolean }) => {
  const c = useColors();
  return (
    <View
      style={{ width: line ? 14 : 8, height: line ? 2 : 8, borderRadius: line ? 1 : 4, backgroundColor: c[color] }}
    />
  );
};

/** What the chosen mark says, above the chart so a finger never covers it. */
export const Readout = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: 6, marginBottom: 14 }} aria-live="polite">
    <T size={13} color="muted">
      {title}
    </T>
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 20, rowGap: 6 }}>{children}</View>
  </View>
);

export const Figure = ({
  label,
  value,
  color,
  line,
}: {
  label: string;
  value: number;
  color?: keyof Colors;
  line?: boolean;
}) => (
  <View>
    <Money value={value} size={17} weight={600} />
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {color && <Swatch color={color} line={line} />}
      <T size={12} color="muted">
        {label}
      </T>
    </View>
  </View>
);
