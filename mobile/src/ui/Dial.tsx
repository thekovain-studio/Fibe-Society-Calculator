import { useRef } from "react";
import { PanResponder, View } from "react-native";
import Svg, { Circle, G, Line, Text as SvgText } from "react-native-svg";
import { monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import { feel } from "./feel";
import { FONT, T } from "./Text";
import { NO_SELECT, useColors } from "./theme";

const SIZE = 216;
const C = SIZE / 2;
const HANDLE = 94;

const point = (angle: number, radius: number): [number, number] => [
  C + radius * Math.sin(angle),
  C - radius * Math.cos(angle),
];

/**
 * A watch-like dial for the day of the month. Only the red handle can be
 * dragged, so scrolling past the dial never changes the date by accident.
 */
export const Dial = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => {
  const c = useColors();
  const [year, month, day] = value.split("-").map(Number);
  const days = new Date(year, month, 0).getDate();
  const angleOf = (d: number) => ((d - 1) / days) * Math.PI * 2;
  const [hx, hy] = point(angleOf(day), HANDLE);

  const setDay = (d: number) => {
    const next = Math.min(days, Math.max(1, d));
    if (next === day) return;
    feel("tick");
    onChange(`${value.slice(0, 8)}${String(next).padStart(2, "0")}`);
  };

  // The finger is followed from where the handle was when it was picked up.
  const start = useRef([0, 0]);
  const latest = useRef({ grab: () => {}, drag: (_dx: number, _dy: number) => {} });
  latest.current = {
    grab: () => {
      feel("tap");
      start.current = [hx - C, hy - C];
    },
    drag: (dx, dy) => {
      const turn = (Math.atan2(start.current[0] + dx, -(start.current[1] + dy)) / (Math.PI * 2) + 1) % 1;
      const next = (Math.round(turn * days) % days) + 1;
      // Stop at the ends of the month instead of jumping from the last day to the first.
      if (Math.abs(next - day) <= days / 2) setDay(next);
    },
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.grab(),
      onPanResponderMove: (_, g) => latest.current.drag(g.dx, g.dy),
    })
  ).current;

  const monthName = monthYear(monthIndex(value));
  const [nx, ny] = point(angleOf(day), 64);

  return (
    <View
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: C,
        alignSelf: "center",
        marginHorizontal: "auto",
        ...NO_SELECT,
        backgroundColor: c.raised,
        boxShadow: c.liftHigh,
      }}
    >
      <Svg width={SIZE} height={SIZE} aria-hidden>
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const major = d === 1 || (d % 5 === 0 && d < 30);
          const [x1, y1] = point(angleOf(d), 101);
          const [x2, y2] = point(angleOf(d), major ? 90 : 95);
          const [tx, ty] = point(angleOf(d), 77);
          return (
            <G key={d}>
              <Line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={major ? c.ink : c.tick}
                strokeWidth={major ? 1.75 : 1.25}
                strokeLinecap="round"
              />
              {major && d !== day && (
                <SvgText x={tx} y={ty + 4} fontSize={12} fontFamily={FONT[500]} fill={c.muted} textAnchor="middle">
                  {d}
                </SvgText>
              )}
            </G>
          );
        })}
        <Line x1={nx} y1={ny} x2={hx} y2={hy} stroke={c.red} strokeWidth={2} />
        <Circle cx={C} cy={C} r={C - 0.5} fill="none" stroke={c.well} />
      </Svg>
      <View
        style={{
          position: "absolute",
          inset: 46,
          borderRadius: 62,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.card,
          boxShadow: c.liftHigh,
        }}
      >
        <T size={38} weight={600}>
          {day}
        </T>
        <T size={13} color="muted">
          {monthName}
        </T>
      </View>
      <View
        {...pan.panHandlers}
        role="slider"
        accessible
        aria-label={t("Closing day")}
        aria-valuemin={1}
        aria-valuemax={days}
        aria-valuenow={day}
        aria-valuetext={`${day} ${monthName}`}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => setDay(day + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
        style={{
          position: "absolute",
          left: hx - 24,
          top: hy - 24,
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 3,
            borderColor: c.raised,
            backgroundColor: c.red,
            boxShadow: "0 3px 8px rgba(30, 30, 50, 0.3)",
          }}
        />
      </View>
    </View>
  );
};
