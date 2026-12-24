import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { EASE, NATIVE, useStill } from "./motion";

const GREEN = require("../../assets/logo-green.png");
const BLUE = require("../../assets/logo-blue.png");
const NAME = require("../../assets/logo-name.png");
/** The same size as on the phone's own start picture, so one turns into the other. */
const MARK = 120;
const RISE = 44;
const WIDE = 196;
const TALL = (WIDE * 270) / 716;
/** The phone fades its start picture out first (see index.ts). Moving sooner would show the logo twice. */
const HOLD = 180;
const PART = 230;
const SNAP = HOLD + PART + 110;
/** From the first movement until the app shows: about a second and a half. */
const LEAVE = SNAP + 830;

const [BLUE_INK, GREEN_INK] = ["#0b6fe0", "#3fa535"];
/** The dots that fly off when the wings meet. */
const SPARKS = Array.from({ length: 10 }, (_, i) => {
  const turn = (i / 10) * Math.PI * 2 + 0.3;
  const far = i % 2 ? 92 : 112;
  return { x: Math.cos(turn) * far, y: Math.sin(turn) * far, size: i % 2 ? 5 : 7, color: i % 3 ? BLUE_INK : GREEN_INK };
});

/**
 * The Fibe Loan Management logo while the app opens: the wings part, snap
 * together, a ring and a few dots fly off, and the name slides out. A tap skips it.
 */
export const Opening = ({ ready, onDone }: { ready: boolean; onDone: () => void }) => {
  const still = useStill();
  const apart = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const away = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;
  const over = useRef(false);
  const finish = () => {
    if (over.current) return;
    over.current = true;
    done.current();
  };

  useEffect(() => {
    if (still) {
      lift.setValue(1);
      return;
    }
    const go = (value: Animated.Value, toValue: number, duration: number, delay: number) =>
      Animated.timing(value, { toValue, duration, delay, easing: EASE, useNativeDriver: NATIVE });
    const show = Animated.parallel([
      Animated.sequence([
        go(apart, 1, PART, HOLD),
        // Past the middle and back: the wings meet with a small bounce.
        Animated.spring(apart, { toValue: 0, stiffness: 420, damping: 17, mass: 0.9, useNativeDriver: NATIVE }),
      ]),
      go(burst, 1, 620, SNAP),
      go(lift, 1, 560, SNAP + 60),
    ]);
    show.start();
    return () => show.stop();
  }, [apart, burst, lift, still]);
  useEffect(() => {
    if (!ready) return;
    const leave = Animated.timing(away, { toValue: 1, duration: still ? 0 : 220, delay: still ? 700 : LEAVE, easing: EASE, useNativeDriver: NATIVE });
    leave.start(({ finished }) => finished && finish());
    return () => leave.stop();
  }, [away, ready, still]);

  const style = useMemo(() => {
    const between = (value: Animated.Value, from: number[], to: number[] | string[]) =>
      value.interpolate({ inputRange: from, outputRange: to as number[], extrapolate: "clamp" });
    // Not held at its ends, so the bounce can go past them.
    const free = (to: number[] | string[]) => apart.interpolate({ inputRange: [0, 1], outputRange: to as number[] });
    return {
      page: { opacity: between(away, [0, 1], [1, 0]) },
      whole: { transform: [{ scale: between(away, [0, 1], [1, 1.08]) }] },
      mark: { transform: [{ translateY: between(lift, [0, 1], [0, -RISE]) }] },
      green: { transform: [{ translateX: free([0, -13]) }, { translateY: free([0, 11]) }, { rotate: free(["0deg", "-9deg"]) as unknown as string }] },
      blue: { transform: [{ translateX: free([0, 14]) }, { translateY: free([0, -12]) }, { rotate: free(["0deg", "8deg"]) as unknown as string }] },
      ring: { opacity: between(burst, [0, 0.05, 1], [0, 0.45, 0]), transform: [{ scale: between(burst, [0, 1], [0.55, 1.75]) }] },
      sparks: SPARKS.map(({ x, y }) => ({
        opacity: between(burst, [0, 0.08, 0.6, 1], [0, 1, 1, 0]),
        transform: [
          { translateX: between(burst, [0, 1], [x * 0.45, x]) },
          { translateY: between(burst, [0, 1], [y * 0.45, y]) },
          { scale: between(burst, [0, 0.3, 1], [0.2, 1, 0.3]) },
        ],
      })),
      // The window and the name inside it slide against each other, so the name is uncovered from the left.
      window: { opacity: between(lift, [0, 0.12], [0, 1]), transform: [{ translateX: between(lift, [0, 1], [-WIDE, 0]) }] },
      name: { transform: [{ translateX: between(lift, [0, 1], [WIDE, 0]) }] },
    };
  }, [apart, away, burst, lift]);

  return (
    <Animated.View testID="opening" style={[StyleSheet.absoluteFill, { zIndex: 10, backgroundColor: "#ffffff" }, style.page]}>
      <View accessible role="img" aria-label="Fibe Loan Management" onStartShouldSetResponder={() => true} onResponderRelease={() => ready && finish()} style={{ flex: 1 }}>
        <Animated.View style={[{ flex: 1, alignItems: "center", justifyContent: "center" }, style.whole]}>
          <Animated.View style={[{ width: MARK, height: MARK, alignItems: "center", justifyContent: "center" }, style.mark]}>
            <Animated.View style={[{ position: "absolute", width: MARK, height: MARK, borderRadius: MARK / 2, borderWidth: 2, borderColor: BLUE_INK }, style.ring]} />
            {SPARKS.map(({ size, color }, i) => (
              <Animated.View key={i} style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style.sparks[i]]} />
            ))}
            <Animated.Image source={GREEN} style={[StyleSheet.absoluteFill, { width: MARK, height: MARK }, style.green]} />
            <Animated.Image source={BLUE} style={[StyleSheet.absoluteFill, { width: MARK, height: MARK }, style.blue]} />
          </Animated.View>
          <View style={{ position: "absolute", top: "50%", marginTop: 34, width: WIDE, height: TALL, overflow: "hidden" }}>
            <Animated.View style={[{ width: WIDE, height: TALL, overflow: "hidden" }, style.window]}>
              <Animated.Image source={NAME} style={[{ width: WIDE, height: TALL }, style.name]} />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
};
