import { View } from "react-native";
import { Enter } from "../ui/motion";
import { T } from "../ui/Text";
import { NO_SELECT, useColors, type Colors } from "../ui/theme";
import { useScrub } from "./useScrub";

export interface TickBar {
  /** 0 to 1 of the chart's height. */
  height: number;
  color: keyof Colors;
}

/**
 * Tick marks standing on a base line. Slide to choose one; the red marker shows
 * which. `level` draws a line across at that height, to compare the marks with.
 */
export const TickBars = ({
  bars,
  scrub,
  label,
  valueText,
  ends,
  level,
  now,
  height = 120,
}: {
  bars: TickBar[];
  scrub: ReturnType<typeof useScrub>;
  label: string;
  valueText: string;
  ends: [string, string];
  level?: number;
  /** Where today sits, 0 to 1, with its label. */
  now?: { at: number; label: string };
  height?: number;
}) => {
  const c = useColors();
  const few = bars.length <= 16;
  return (
    <View>
      <View
        {...scrub.props}
        aria-label={label}
        aria-valuetext={valueText}
        style={{ height, cursor: "pointer", ...NO_SELECT }}
      >
        <Enter
          kind="up"
          height={height}
          style={{ position: "absolute", inset: 0, flexDirection: "row", alignItems: "flex-end" }}
        >
        {bars.map((bar, i) => {
          const chosen = i === scrub.at;
          return (
            <View
              key={i}
              pointerEvents="none"
              style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" }}
            >
              {chosen && (
                <View
                  style={{ position: "absolute", top: 0, bottom: 0, width: 1.5, backgroundColor: c.red }}
                />
              )}
              {chosen && (
                <View
                  style={{
                    position: "absolute",
                    top: -3,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: c.red,
                  }}
                />
              )}
              <View
                style={{
                  width: few ? "55%" : 2,
                  maxWidth: 16,
                  height: `${Math.max(1.5, bar.height * 88)}%`,
                  borderTopLeftRadius: few ? 4 : 1,
                  borderTopRightRadius: few ? 4 : 1,
                  backgroundColor: c[bar.color],
                }}
              />
            </View>
          );
        })}
        </Enter>
        {level !== undefined && (
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: 0, right: 0, bottom: `${level * 88}%`, height: 2, backgroundColor: c.ink }}
          />
        )}
      </View>
      <View style={{ height: 1, backgroundColor: c.tick }} />
      <View style={{ height: 22, flexDirection: "row", justifyContent: "space-between", paddingTop: 4 }}>
        <T size={12} color="muted">
          {ends[0]}
        </T>
        <T size={12} color="muted">
          {ends[1]}
        </T>
        {now && now.at > 0.2 && now.at < 0.8 && (
          <View style={{ position: "absolute", top: 4, left: `${now.at * 100}%`, width: 80, marginLeft: -40 }}>
            <T size={12} weight={600} color="redText" center>
              {now.label}
            </T>
          </View>
        )}
      </View>
    </View>
  );
};
