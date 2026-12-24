import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, type StyleProp, type ViewStyle } from "react-native";

/** Movement runs on the phone's own animation thread, so it stays smooth while the app works. A browser has none. */
export const NATIVE = Platform.OS !== "web";
/** Leaves quickly and settles softly. Used for everything that moves. */
export const EASE = Easing.bezier(0.32, 0.72, 0, 1);

let reduced = false;
const watchers = new Set<() => void>();
const setReduced = (on: boolean) => {
  reduced = on;
  watchers.forEach((tell) => tell());
};
let stopListening: (() => void) | null = null;
const watch = (tell: () => void) => {
  watchers.add(tell);
  if (!stopListening) {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => {});
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    stopListening = () => listener.remove();
  }
  return () => {
    watchers.delete(tell);
    if (watchers.size) return;
    stopListening?.();
    stopListening = null;
  };
};
/** True when the phone asks for less movement. */
export const useStill = () => useSyncExternalStore(watch, () => reduced, () => false);

const move = (value: Animated.Value, toValue: number, duration: number, delay = 0) =>
  Animated.timing(value, { toValue, duration, delay, easing: EASE, useNativeDriver: NATIVE });

/** A bead that slides to the chosen place. `to` starts it before the rest of the screen has caught up. */
export const useBead = (index: number) => {
  const still = useStill();
  const at = useRef(new Animated.Value(index)).current;
  const target = useRef(index);
  const to = (next: number) => {
    if (next === target.current) return;
    target.current = next;
    move(at, next, still ? 0 : 360).start();
  };
  useEffect(() => to(index));
  return { at, to };
};

/** Rises into place when shown and sinks away when not, instead of popping in and out. */
export const Appear = ({ show, children }: { show: boolean; children: ReactNode }) => {
  const still = useStill();
  const [kept, setKept] = useState(show);
  if (show && !kept) setKept(true);
  const last = useRef(children);
  if (show) last.current = children;
  const at = useRef(new Animated.Value(show ? 1 : 0)).current;
  const style = useMemo(
    () => ({ opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }),
    [at]
  );
  useEffect(() => {
    const change = move(at, show ? 1 : 0, still ? 0 : show ? 340 : 200);
    change.start(({ finished }) => finished && !show && setKept(false));
    return () => change.stop();
  }, [at, show, still]);

  if (!kept) return null;
  return (
    <Animated.View aria-hidden={!show} pointerEvents={show ? "box-none" : "none"} style={style}>
      {last.current}
    </Animated.View>
  );
};

type Entrance = "up" | "swell" | "side" | "turn";

/** How a chart arrives: bars grow from their base line, a pie turns into place. */
export const Enter = ({
  kind,
  height = 0,
  order = 0,
  style,
  children,
}: {
  kind: Entrance;
  /** Needed by "up", to keep the base line where it is. */
  height?: number;
  /** Later ones follow a moment behind. */
  order?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) => {
  const still = useStill();
  const at = useRef(new Animated.Value(still ? 1 : 0)).current;
  const moving = useMemo(() => {
    const go = (from: number, to: number) => at.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
    const transform = {
      up: [{ translateY: go(height / 2, 0) }, { scaleY: go(0.01, 1) }],
      swell: [{ scaleY: go(0.05, 1) }],
      side: [{ translateX: go(-28, 0) }],
      turn: [{ rotate: at.interpolate({ inputRange: [0, 1], outputRange: ["-70deg", "0deg"] }) }, { scale: go(0.86, 1) }],
    }[kind];
    return { opacity: go(0, 1), transform };
  }, [at, height, kind]);
  useEffect(() => {
    const entrance = move(at, 1, still ? 0 : 620, still ? 0 : 90 + order * 45);
    entrance.start();
    return () => entrance.stop();
  }, [at, order, still]);
  return (
    <Animated.View pointerEvents="none" style={[style, moving]}>
      {children}
    </Animated.View>
  );
};

/** A small lift when `value` changes, so the eye catches the new amount. */
export const Fresh = ({ value, children }: { value: number; children: ReactNode }) => {
  const still = useStill();
  const at = useRef(new Animated.Value(1)).current;
  const before = useRef(value);
  const style = useMemo(
    () => ({
      opacity: at.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
      transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
    }),
    [at]
  );
  useLayoutEffect(() => {
    if (before.current === value) return;
    before.current = value;
    if (still) return;
    at.setValue(0);
    move(at, 1, 320).start();
  }, [at, still, value]);
  return <Animated.View style={style}>{children}</Animated.View>;
};
