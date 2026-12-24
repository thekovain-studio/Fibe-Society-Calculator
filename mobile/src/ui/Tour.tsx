import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { AccessibilityInfo, Animated, View, type ScrollView, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t, type Lang } from "../i18n";
import type { Screen } from "../LoanApp";
import type { LoanForm } from "../loanForm";
import { EXAMPLE, rememberTour, tourSteps } from "../tour";
import { Button, Round, Segmented, TextButton } from "./controls";
import { EASE, NATIVE, useStill } from "./motion";
import { T } from "./Text";
import { useColors } from "./theme";

type Place = ComponentRef<typeof View>;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const spots = new Map<string, Place>();

/** Marks something the tour can light up or press. */
export const Spot = ({ id, style, children }: { id: string; style?: StyleProp<ViewStyle>; children: ReactNode }) => {
  const view = useRef<Place>(null);
  useEffect(() => {
    const here = view.current;
    if (here) spots.set(id, here);
    return () => {
      // The next screen may already have put its own in place.
      if (spots.get(id) === here) spots.delete(id);
    };
  }, [id]);
  return (
    <View ref={view} collapsable={false} style={style}>
      {children}
    </View>
  );
};

/** Where something is on the screen, or null when it cannot be told. */
const measure = (view: Place | null | undefined) =>
  new Promise<Box | null>((found) => {
    if (!view) return found(null);
    const late = setTimeout(() => found(null), 150);
    view.measureInWindow((x, y, w, h) => {
      clearTimeout(late);
      found(w && h ? { x, y, w, h } : null);
    });
  });

const PAD = 6;
const FINGER = 30;
const NOWHERE: Box = { x: 0, y: 0, w: 0, h: 0 };

/**
 * Shows how the app is used, on the app's own screens. It presses, types and
 * moves on by itself; the person can pause it, step through it or leave.
 */
export const Tour = ({
  screen,
  go,
  show,
  page,
  scrolled,
  lang,
  onLang,
  close,
  onEnd,
}: {
  screen: Screen;
  go: (screen: Screen) => void;
  /** Puts the example loan on screen, or takes it away again. */
  show: (form: LoanForm | null) => void;
  page: RefObject<ComponentRef<typeof ScrollView> | null>;
  scrolled: RefObject<number>;
  lang: Lang;
  onLang: (lang: Lang) => void;
  /** Filled while the tour is open, so that the phone's back button can end it. */
  close: RefObject<(() => void) | null>;
  onEnd: () => void;
}) => {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const still = useStill();
  const [steps] = useState(tourSteps);
  const [at, setAt] = useState(0);
  const [arrived, setArrived] = useState(true);
  const [played, setPlayed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reader, setReader] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [box, setBox] = useState<Box | null>(null);
  const [tipHeight, setTipHeight] = useState(200);

  const step = steps[at];
  const last = at === steps.length - 1;
  const root = useRef<Place>(null);
  const now = useRef({ screen, insets, size, tipHeight });
  now.current = { screen, insets, size, tipHeight };

  const leave = () => {
    rememberTour();
    show(null);
    go("home");
    onEnd();
  };
  const move = (next: number) => {
    if (next < 0 || next >= steps.length) return;
    setArrived(false);
    setPlayed(false);
    setAt(next);
  };
  const leaving = useRef(leave);
  leaving.current = leave;

  useEffect(() => {
    // A browser always answers yes, so only a phone is asked.
    if (NATIVE) AccessibilityInfo.isScreenReaderEnabled().then(setReader, () => {});
    close.current = () => leaving.current();
    return () => {
      close.current = null;
    };
  }, [close]);

  // The finger, and the ring it leaves when it presses.
  const finger = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const seen = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let live = true;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const wait = (ms: number) => new Promise<void>((done) => timers.push(setTimeout(done, ms)));
    const find = async (id: string) => {
      const [here, frame] = await Promise.all([measure(spots.get(id)), measure(root.current)]);
      return here && frame ? { ...here, x: here.x - frame.x, y: here.y - frame.y } : null;
    };
    const glide = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, { toValue, duration, easing: EASE, useNativeDriver: NATIVE }).start();

    const press = async (id: string) => {
      const target = await find(id);
      if (!live || !target) return;
      setBox(target);
      finger.setValue({ x: now.current.size.w / 2 - FINGER / 2, y: now.current.size.h * 0.6 });
      glide(seen, 1, 200);
      Animated.timing(finger, {
        toValue: { x: target.x + (target.w - FINGER) / 2, y: target.y + (target.h - FINGER) / 2 },
        duration: 620,
        easing: EASE,
        useNativeDriver: NATIVE,
      }).start();
      await wait(680);
      if (!live) return;
      ring.setValue(0);
      glide(ring, 1, 420);
      await wait(260);
    };

    const run = async () => {
      if (step.tap && !still && now.current.screen !== step.screen) await press(step.tap);
      if (!live) return;
      glide(seen, 0, 200);
      show(step.form);
      if (now.current.screen !== step.screen) {
        go(step.screen);
        await wait(still ? 150 : 520);
      }
      if (!live) return;

      let target = step.spot ? await find(step.spot) : null;
      if (!live) return;
      if (target) {
        const { insets: edge, size: all, tipHeight: tip } = now.current;
        const top = edge.top + 68;
        const room = all.h - tip - edge.bottom - 36;
        if (target.y < edge.top || (target.y + target.h > room && target.y > top)) {
          page.current?.scrollTo({ y: Math.max(0, scrolled.current + target.y - top), animated: !still });
          await wait(still ? 60 : 420);
          if (!live) return;
          target = await find(step.spot!);
          if (!live) return;
        }
      }
      setBox(target);
      setArrived(true);

      if (step.type) {
        let form = step.form;
        await wait(still ? 0 : 700);
        for (const field of step.type) {
          const digits = String(EXAMPLE[field]);
          for (let n = still ? digits.length : 1; n <= digits.length; n++) {
            if (!live) return;
            form = { ...form, [field]: Number(digits.slice(0, n)) };
            show(form);
            await wait(still ? 0 : 90);
          }
          await wait(still ? 0 : 320);
        }
      }
      if (step.then) {
        await wait(still ? 0 : 1100);
        if (!live) return;
        show({ ...step.form, ...step.then });
      }
      if (live) setPlayed(true);
    };
    run();
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
    // A step plays once, when it is reached.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  // Moves on once there was time to read. Never by itself for someone who asked for calm or listens to the screen.
  const byItself = at > 0 && !last && !still && !reader;
  const read = useRef(new Animated.Value(0)).current;
  const next = useRef(move);
  next.current = move;
  useEffect(() => {
    read.setValue(0);
    if (!byItself || !played || paused) return;
    const duration = Math.max(3600, t(step.text).length * 60);
    const line = Animated.timing(read, { toValue: 1, duration, useNativeDriver: NATIVE, easing: (x) => x });
    line.start();
    // A clock of its own: a phone may skip the drawing of the line, but not the time to read.
    const timer = setTimeout(() => next.current(at + 1), duration);
    return () => {
      line.stop();
      clearTimeout(timer);
    };
  }, [at, byItself, paused, played, read, step.text]);

  // Where the words go: under what is lit up, else over it, else at the bottom with the light cut short.
  const floor = size.h - insets.bottom - 12;
  const lit = box && { x: box.x - PAD, y: box.y - PAD, w: box.w + PAD * 2, h: box.h + PAD * 2 };
  let place: ViewStyle;
  if (!lit) place = { top: Math.max(insets.top + 12, (size.h - tipHeight) / 2) };
  else if (lit.y + lit.h + 12 + tipHeight <= floor) place = { top: lit.y + lit.h + 12 };
  else if (lit.y - 12 - tipHeight >= insets.top) place = { bottom: size.h - lit.y + 12 };
  else {
    place = { bottom: insets.bottom + 12 };
    lit.h = Math.max(48, Math.min(lit.h, floor - tipHeight - 12 - lit.y));
  }

  return (
    <View
      ref={root}
      testID="tour"
      collapsable={false}
      aria-modal
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      onStartShouldSetResponder={() => true}
      style={{ position: "absolute", inset: 0, overflow: "hidden" }}
    >
      <Shade box={lit ?? { ...NOWHERE, x: size.w / 2, y: size.h / 2 }} reach={size.w + size.h} still={still} />

      <Animated.View
        pointerEvents="none"
        aria-hidden
        style={{ position: "absolute", width: FINGER, height: FINGER, opacity: seen, transform: finger.getTranslateTransform() }}
      >
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: FINGER,
            borderWidth: 2,
            borderColor: c.red,
            opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.4] }) }],
          }}
        />
        <Animated.View
          style={{
            flex: 1,
            borderRadius: FINGER,
            borderWidth: 3,
            borderColor: "#ffffff",
            backgroundColor: c.red,
            transform: [{ scale: ring.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0.75, 1] }) }],
          }}
        />
      </Animated.View>

      {arrived && size.h > 0 && (
        <Rise key={at} still={still} style={[{ position: "absolute", left: 16, right: 16 }, place]}>
          <View
            aria-live="polite"
            onLayout={(e) => setTipHeight(e.nativeEvent.layout.height)}
            style={{ gap: 12, padding: 16, borderRadius: 20, overflow: "hidden", backgroundColor: c.raised }}
          >
            <View style={{ gap: 4 }}>
              {at > 0 && !last && (
                <T size={12} color="muted">
                  {t("{n} of {total}", { n: at, total: steps.length - 2 })}
                </T>
              )}
              <T testID="tour-title" size={17} weight={600} role="heading">
                {t(step.title)}
              </T>
              <T color="muted">{t(step.text)}</T>
            </View>
            {at === 0 ? (
              <>
                <Segmented<Lang>
                  label="Language (भाषा)"
                  value={lang}
                  onChange={onLang}
                  options={[
                    { value: "en", label: "English" },
                    { value: "hi", label: "हिन्दी" },
                  ]}
                />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Button kind="main" label={t("Start the tour")} onPress={() => move(1)} />
                  <Button label={t("Skip")} onPress={leave} />
                </View>
              </>
            ) : last ? (
              <View style={{ flexDirection: "row" }}>
                <Button kind="main" label={t("Start using the app")} onPress={leave} />
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TextButton label={t("Skip")} onPress={leave} />
                <View style={{ flex: 1 }} />
                {byItself && (
                  <Round
                    icon={paused ? "play" : "pause"}
                    label={t(paused ? "Carry on" : "Pause the tour")}
                    onPress={() => setPaused(!paused)}
                  />
                )}
                <Round icon="back" label={t("Previous step")} onPress={() => move(at - 1)} />
                <Round icon="next" label={t("Next step")} onPress={() => move(at + 1)} />
              </View>
            )}
            {byItself && (
              <Animated.View
                aria-hidden
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 3,
                  backgroundColor: c.strong,
                  transformOrigin: "left",
                  transform: [{ scaleX: read }],
                }}
              />
            )}
          </View>
        </Rise>
      )}
    </View>
  );
};

/** Darkens everything but one place. The dark is a very wide border, which leaves a clean rounded opening. */
const Shade = ({ box, reach, still }: { box: Box; reach: number; still: boolean }) => {
  const values = useRef({
    x: new Animated.Value(box.x),
    y: new Animated.Value(box.y),
    w: new Animated.Value(box.w),
    h: new Animated.Value(box.h),
  }).current;
  const { x, y, w, h } = box;
  useEffect(() => {
    const slide = Animated.parallel(
      (["x", "y", "w", "h"] as const).map((side) =>
        Animated.timing(values[side], { toValue: { x, y, w, h }[side], duration: still ? 0 : 380, easing: EASE, useNativeDriver: false })
      )
    );
    slide.start();
    return () => slide.stop();
  }, [values, still, x, y, w, h]);
  const outer = useMemo(
    () => ({
      left: Animated.subtract(values.x, reach),
      top: Animated.subtract(values.y, reach),
      width: Animated.add(values.w, reach * 2),
      height: Animated.add(values.h, reach * 2),
    }),
    [values, reach]
  );
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", borderWidth: reach, borderRadius: reach + 22, borderColor: "rgba(8, 8, 12, 0.62)" }, outer]}
    />
  );
};

const Rise = ({ still, style, children }: { still: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) => {
  const at = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    const rise = Animated.timing(at, { toValue: 1, duration: 320, easing: EASE, useNativeDriver: NATIVE });
    rise.start();
    return () => rise.stop();
  }, [at]);
  return (
    <Animated.View
      style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
};
