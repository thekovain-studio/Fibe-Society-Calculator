import { useEffect, useMemo, useRef } from "react";
import { Animated, AppState, Dimensions, Platform, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { NATIVE, useStill } from "./motion";
import { useColors } from "./theme";

const GAP = 10;
/** Strips of dots that light up one after another. Each is a picture only as tall as itself. */
const BANDS = 14;
/** How far the wave bends, and how far its edge is scattered. */
const BEND = 44;
const SCATTER = 80;
/** Seconds to travel down the screen and back up. */
const SECONDS = 26;
/**
 * Every step makes the phone draw the whole screen again, with all its soft shadows.
 * The wave is so slow that ten steps a second look the same as sixty.
 */
const STEP_MS = 100;
/** The wave rests when nobody has touched the app for this long, to spare the battery. */
export const REST_MS = 20_000;

let wake: (() => void) | null = null;
/** Told about every touch, so that the wave goes on from where it stopped. */
export const wakeDots = () => wake?.();

/** The same "random" number for the same dot every time. */
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

export interface Band {
  top: number;
  height: number;
  d: string;
}

/** Every dot of the screen, sorted into the band the wave reaches it with. */
export const dotBands = (width: number, height: number): Band[] => {
  const dots = Array.from({ length: BANDS }, () => [] as Array<[number, number]>);
  const reach = height + 2 * BEND + SCATTER;
  for (let y = GAP / 2; y < height; y += GAP)
    for (let x = GAP / 2; x < width; x += GAP) {
      const bent = y + BEND + BEND * Math.sin((x / width) * Math.PI * 1.5) + noise(x, y) * SCATTER;
      dots[Math.min(BANDS - 1, Math.floor((bent / reach) * BANDS))].push([x, y]);
    }
  return dots
    .filter((band) => band.length)
    .map((band) => {
      const top = band[0][1] - GAP / 2;
      const bottom = band[band.length - 1][1] + GAP / 2;
      // A very short line with round ends is a dot.
      return { top, height: bottom - top, d: band.map(([x, y]) => `M${x} ${y - top}h.01`).join("") };
    });
};

const STEPS = Array.from({ length: 49 }, (_, i) => i / 48);
/** How strongly a band is lit at each step. The wave slows down and turns at both ends. */
export const glow = (band: number, bands: number) =>
  STEPS.map((s) => {
    const front = (1 - Math.cos(s * Math.PI * 2)) / 2;
    return Math.exp(-(((front - (band + 0.5) / bands) / 0.17) ** 2));
  });

/** A field of dots over the whole screen, with a slow wave going down it and back up. */
export const Dots = () => {
  const c = useColors();
  const still = useStill();
  const window = useWindowDimensions();
  const width = Math.min(480, window.width);
  // The full screen on a phone, so the keyboard does not change it.
  const height = Math.round(Platform.OS === "web" ? window.height : Math.max(window.height, Dimensions.get("screen").height));
  const bands = useMemo(() => dotBands(width, height), [width, height]);
  const time = useRef(new Animated.Value(0)).current;
  const at = useRef(0);
  // Made once for each size: new links to `time` on every redraw would stop the animation.
  const layers = useMemo(
    () =>
      bands.map((_, i) => {
        const light = glow(i, bands.length);
        const follow = (from: number, by: number) =>
          time.interpolate({ inputRange: STEPS, outputRange: light.map((g) => from + by * g) });
        return { opacity: follow(0.22, 0.78), transform: [{ translateY: follow(0, 5) }] };
      }),
    [bands, time]
  );

  useEffect(() => {
    if (still) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let touched = 0;
    const rest = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const step = () => {
      if (Date.now() - touched > REST_MS) return rest();
      at.current = (at.current + STEP_MS / 1000 / SECONDS) % 1;
      Animated.timing(time, { toValue: at.current, duration: 0, useNativeDriver: NATIVE, isInteraction: false }).start();
    };
    const go = () => {
      touched = Date.now();
      timer ??= setInterval(step, STEP_MS);
    };
    go();
    wake = go;
    const back = AppState.addEventListener("change", (state) => state === "active" && go());
    return () => {
      rest();
      wake = null;
      back.remove();
    };
  }, [still, time, layers]);

  return (
    <View pointerEvents="none" aria-hidden style={{ position: "absolute", top: 0, left: 0, width, height }}>
      {bands.map((band, i) => (
        <Animated.View
          key={i}
          style={[
            { position: "absolute", top: band.top, left: 0, width, height: band.height },
            still ? { opacity: 0.45 } : layers[i],
          ]}
        >
          <Svg width={width} height={band.height}>
            <Path d={band.d} stroke={c.dotLive} strokeWidth={2.1} strokeLinecap="round" />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
};
