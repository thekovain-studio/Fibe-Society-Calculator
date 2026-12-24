import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { t } from "../i18n";
import { Button } from "./controls";
import { Money, T } from "./Text";
import { useColors } from "./theme";

export const Row = ({ cells, head, strong }: { cells: ReactNode[]; head?: boolean; strong?: boolean }) => {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 8,
        paddingVertical: 6,
        borderTopWidth: head ? 0 : 1,
        borderTopColor: c.well,
      }}
    >
      {cells.map((cell, i) => (
        <View key={i} style={{ flex: i ? 1 : 1.15, alignItems: i ? "flex-end" : "flex-start" }}>
          {typeof cell === "string" ? (
            <T size={head ? 12 : 14} color={head ? "muted" : "ink"} weight={strong ? 600 : 500}>
              {cell}
            </T>
          ) : (
            cell
          )}
        </View>
      ))}
    </View>
  );
};

const FIRST = 12;
const MORE = 60;

/** Long tables open a part at a time, so the screen stays quick. */
export const Table = ({ head, rows }: { head: string[]; rows: Array<Array<string | number>> }) => {
  const [shown, setShown] = useState(FIRST);
  const left = rows.length - shown;
  return (
    <View>
      <Row head cells={head} />
      {rows.slice(0, shown).map((row, i) => (
        <Row key={i} cells={row.map((x, k) => (typeof x === "number" ? <Money key={k} value={x} /> : x))} />
      ))}
      {left > 0 && (
        <View style={{ flexDirection: "row", marginTop: 8 }}>
          <Button label={t("Show {n} more", { n: Math.min(MORE, left) })} onPress={() => setShown(shown + MORE)} />
        </View>
      )}
    </View>
  );
};
