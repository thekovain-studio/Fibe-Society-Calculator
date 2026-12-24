import { View } from "react-native";
import { longDate, weekdays } from "../i18n";
import { monthKeyFromIndex } from "../loanEngine";
import { today } from "../loanForm";
import { Touch } from "./controls";
import { T } from "./Text";
import { useColors } from "./theme";

const chunk = <V,>(list: V[], size: number): V[][] =>
  list.length ? [list.slice(0, size), ...chunk(list.slice(size), size)] : [];

/** The days of one month. Weeks start on Monday, today is red, and a dot marks a day with something on it. */
export const MonthGrid = ({
  month,
  chosen,
  marked,
  onPick,
}: {
  month: number;
  chosen: string;
  /** What is on that day, in words, or nothing. */
  marked?: (date: string) => string;
  onPick: (date: string) => void;
}) => {
  const c = useColors();
  const year = Math.floor(month / 12);
  const days = new Date(year, (month % 12) + 1, 0).getDate();
  const blanks = (new Date(year, month % 12, 1).getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => i - blanks + 1);

  return (
    <View>
      <View style={{ flexDirection: "row" }} aria-hidden>
        {weekdays().map((day) => (
          <T key={day} size={12} color="muted" center style={{ flex: 1 }}>
            {day}
          </T>
        ))}
      </View>
      {chunk(cells, 7)
        .filter((week) => week.some((d) => d >= 1 && d <= days))
        .map((week) => (
          <View key={week[0]} style={{ flexDirection: "row" }}>
            {week.map((d) => {
              if (d < 1 || d > days) return <View key={d} style={{ flex: 1 }} />;
              const date = `${monthKeyFromIndex(month)}-${String(d).padStart(2, "0")}`;
              const on = date === chosen;
              const mark = marked?.(date) ?? "";
              return (
                <Touch
                  kind="tick"
                  key={d}
                  role="button"
                  aria-label={mark ? `${longDate(date)}, ${mark}` : longDate(date)}
                  aria-selected={on}
                  onPress={() => onPick(date)}
                  style={{ flex: 1, height: 42, alignItems: "center", justifyContent: "center" }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: on ? c.strong : undefined,
                    }}
                  >
                    <T weight={mark ? 600 : 500} color={on ? "onStrong" : date === today() ? "redText" : "ink"}>
                      {d}
                    </T>
                    {!!mark && (
                      <View
                        style={{ position: "absolute", bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: on ? c.onStrong : c.ink }}
                      />
                    )}
                  </View>
                </Touch>
              );
            })}
          </View>
        ))}
    </View>
  );
};
