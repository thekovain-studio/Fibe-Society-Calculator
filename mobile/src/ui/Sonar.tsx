import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { t } from "../i18n";
import { Icon } from "./Icon";
import { EASE, NATIVE, useStill } from "./motion";
import { useColors } from "./theme";

const SIZE = 232;
const MID = SIZE / 2;
export const TICKS = 72;
const CORE = 64;
/** One ring leaves the phone this often. */
const BEAT = 2600;
const RINGS = [0, 1, 2];

/**
 * A sonar around the phone. The rings leave while the network is being
 * searched, and the ticks on the rim fill up with the addresses already asked.
 */
export const Sonar = ({ searching, progress, found }: { searching: boolean; progress: number; found: boolean }) => {
  const c = useColors();
  const still = useStill();
  const time = useRef(new Animated.Value(0)).current;
  const echo = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!searching || still) return;
    time.setValue(0);
    const loop = Animated.loop(
      Animated.timing(time, { toValue: 1, duration: BEAT, easing: Easing.linear, useNativeDriver: NATIVE, isInteraction: false })
    );
    loop.start();
    return () => loop.stop();
  }, [searching, still, time]);

  useEffect(() => {
    const appear = Animated.timing(echo, { toValue: found ? 1 : 0, duration: still ? 0 : 620, easing: EASE, useNativeDriver: NATIVE });
    appear.start();
    return () => appear.stop();
  }, [echo, found, still]);

  // Three rings, a third of a beat apart, made from one clock.
  const rings = useMemo(
    () =>
      RINGS.map((i) => {
        const at = Animated.modulo(Animated.add(time, i / RINGS.length), 1);
        return {
          opacity: at.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.75, 0] }),
          transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [CORE / SIZE, 0.92] }) }],
        };
      }),
    [time]
  );
  const lit = found ? TICKS : Math.round(progress * TICKS);
  const percent = Math.round(progress * 100);

  return (
    <View
      role="progressbar"
      aria-label={t("Searching for the server")}
      aria-valuenow={found ? 100 : percent}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }} aria-hidden>
        {[0.42, 0.68].map((r) => (
          <Circle key={r} cx={MID} cy={MID} r={MID * r} stroke={c.tick} strokeWidth={1} strokeDasharray="1 6" strokeLinecap="round" fill="none" />
        ))}
        {Array.from({ length: TICKS }, (_, i) => {
          const angle = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
          const inner = MID - (i % 6 ? 9 : 13);
          return (
            <Line
              key={i}
              x1={MID + Math.cos(angle) * inner}
              y1={MID + Math.sin(angle) * inner}
              x2={MID + Math.cos(angle) * (MID - 2)}
              y2={MID + Math.sin(angle) * (MID - 2)}
              stroke={i < lit ? c.ink : c.tick}
              strokeWidth={i < lit ? 2 : 1.5}
              strokeLinecap="round"
            />
          );
        })}
      </Svg>

      {searching &&
        !still &&
        rings.map((ring, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[{ position: "absolute", width: SIZE, height: SIZE, borderRadius: MID, borderWidth: 2, borderColor: c.ink }, ring]}
          />
        ))}

      <View
        style={{
          width: CORE,
          height: CORE,
          borderRadius: CORE / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.strong,
          boxShadow: c.liftHigh,
        }}
      >
        <Icon name="phone" size={28} color={c.onStrong} />
      </View>

      {/* The server, where its echo came back from. */}
      <Animated.View
        aria-hidden
        pointerEvents="none"
        style={{
          position: "absolute",
          left: MID + 38,
          top: MID - 82,
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.raised,
          boxShadow: c.liftHigh,
          opacity: echo,
          transform: [{ scale: echo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      >
        <Icon name="server" />
      </Animated.View>
    </View>
  );
};
