import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, useWindowDimensions, View } from "react-native";
import { EASE, NATIVE, useStill } from "./motion";

interface PaneInfo {
  key: number;
  id: string;
  order: number;
  /** Where it comes in from: 1 is the right, -1 the left, 0 already in place. */
  from: number;
  /** Where it leaves to, once another screen takes over. */
  to?: number;
}

/**
 * Slides from one screen to the next, in the direction of travel. `order` says
 * where a screen sits from left to right. A screen that is already moving
 * carries on from where it is when the next one is chosen.
 */
export const Flow = ({ id, order, children }: { id: string; order: number; children: ReactNode }) => {
  const still = useStill();
  const [panes, setPanes] = useState<PaneInfo[]>([{ key: 0, id, order, from: 0 }]);
  const now = panes[panes.length - 1];
  if (id !== now.id) {
    const way = order >= now.order ? 1 : -1;
    const next = { key: now.key + 1, id, order, from: still ? 0 : way };
    setPanes(still ? [next] : [{ ...now, to: -way }, next]);
  }
  return (
    <View style={{ flex: 1, overflow: "hidden" }}>
      {panes.map((pane) => (
        <Pane
          key={pane.key}
          from={pane.from}
          to={pane.to}
          onGone={() => setPanes((all) => all.filter((x) => x.key !== pane.key))}
        >
          {children}
        </Pane>
      ))}
    </View>
  );
};

const Pane = ({
  from,
  to,
  onGone,
  children,
}: {
  from: number;
  to?: number;
  onGone: () => void;
  children: ReactNode;
}) => {
  const leaving = to !== undefined;
  // A leaving screen stays exactly as it was, and is not drawn again.
  const kept = useRef(children);
  if (!leaving) kept.current = children;

  const width = Math.min(480, useWindowDimensions().width);
  const at = useRef(new Animated.Value(from)).current;
  const style = useMemo(
    () => ({ transform: [{ translateX: at.interpolate({ inputRange: [-1, 1], outputRange: [-width, width] }) }] }),
    [at, width]
  );
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    const slide = Animated.timing(at, { toValue: to ?? 0, duration: 420, easing: EASE, useNativeDriver: NATIVE });
    slide.start(({ finished }) => finished && to !== undefined && gone.current());
    return () => slide.stop();
  }, [at, to]);

  return (
    <Animated.View
      aria-hidden={leaving}
      pointerEvents={leaving ? "none" : "auto"}
      style={[{ position: "absolute", inset: 0 }, style]}
    >
      {kept.current}
    </Animated.View>
  );
};
