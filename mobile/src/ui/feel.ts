import * as Haptics from "expo-haptics";
import "../storage";

const KEY = "fibe-feel";
const saved = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};
let on = saved();

export const feelOn = () => on;
export const setFeel = (next: boolean) => {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    // the choice then lasts until the app closes
  }
};

const PLAY = {
  /** A button was pressed. */
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  /** One step on a dial, a chart or a set of choices. */
  tick: () => Haptics.selectionAsync(),
  done: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  wrong: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};
export type Feel = keyof typeof PLAY;

/** Never gets in the way: a phone that cannot vibrate simply does not. */
export const feel = (kind: Feel) => {
  if (on) PLAY[kind]().catch(() => {});
};
