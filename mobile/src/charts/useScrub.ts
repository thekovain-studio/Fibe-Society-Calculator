import { useRef, useState } from "react";
import { PanResponder, type LayoutChangeEvent, type ViewProps } from "react-native";
import { feel } from "../ui/feel";

/**
 * Touch or slide across a chart to pick one of `count` columns. A mostly
 * vertical movement still scrolls the page. Screen readers can step through it.
 */
export const useScrub = (count: number, first: number) => {
  const [chosen, setChosen] = useState(first);
  const at = Math.min(count - 1, Math.max(0, chosen));
  const shown = useRef(at);
  shown.current = at;
  const choose = (next: number) => {
    if (next === shown.current) return;
    shown.current = next;
    feel("tick");
    setChosen(next);
  };
  const width = useRef(1);
  const from = useRef(0);
  const latest = useRef(count);
  latest.current = count;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onShouldBlockNativeResponder: () => false,
      onPanResponderGrant: (e) => {
        from.current = e.nativeEvent.locationX;
        move(0);
      },
      onPanResponderMove: (_, g) => move(g.dx),
    })
  ).current;
  function move(dx: number) {
    const share = (from.current + dx) / width.current;
    const last = latest.current - 1;
    choose(Math.min(last, Math.max(0, Math.floor(share * latest.current))));
  }

  const props: ViewProps = {
    ...pan.panHandlers,
    accessible: true,
    role: "slider",
    "aria-valuemin": 1,
    "aria-valuemax": count,
    "aria-valuenow": at + 1,
    accessibilityActions: [{ name: "increment" }, { name: "decrement" }],
    onAccessibilityAction: (e) =>
      choose(Math.min(count - 1, Math.max(0, at + (e.nativeEvent.actionName === "increment" ? 1 : -1)))),
    onLayout: (e: LayoutChangeEvent) => {
      width.current = Math.max(1, e.nativeEvent.layout.width);
    },
  };
  return { at, props };
};
