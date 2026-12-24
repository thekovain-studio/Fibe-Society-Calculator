import type { ViewStyle } from "react-native";
import { createContext, useContext } from "react";

export type ThemeName = "light" | "dark";

/*
 * Soft grey surfaces, black numerals, raised white controls, and fine tick
 * marks for anything measured. Black means "chosen" or "the main action".
 * Red only means "look here": today's position, unpaid months, a warning.
 */
const light = {
  page: "#ececee",
  card: "#f6f6f8",
  glass: "rgba(250, 250, 252, 0.76)",
  rim: "rgba(255, 255, 255, 0.95)",
  raised: "#ffffff",
  well: "#e4e4e8",
  ink: "#0e0e10",
  muted: "#626268",
  faint: "#8b8b92",
  tick: "#c6c6cc",
  strong: "#0e0e10",
  onStrong: "#ffffff",
  red: "#e5252d",
  redText: "#c11a22",
  onRed: "#ffffff",
  dotLive: "#a9a9b4",
  lift: "inset 0 1px 0 #ffffff, 0 1px 2px rgba(30, 30, 50, 0.05), 0 8px 20px rgba(30, 30, 50, 0.07)",
  sheen: "inset 0 20px 24px -18px #ffffff, 0 1px 2px rgba(30, 30, 50, 0.05), 0 10px 24px rgba(30, 30, 50, 0.08)",
  liftHigh:
    "inset 0 1px 0 #ffffff, 0 2px 4px rgba(30, 30, 50, 0.07), 0 14px 32px rgba(30, 30, 50, 0.16)",
};
export type Colors = typeof light;

const dark: Colors = {
  page: "#111113",
  card: "#1b1b1e",
  glass: "rgba(33, 33, 37, 0.76)",
  rim: "rgba(255, 255, 255, 0.1)",
  raised: "#2b2b30",
  well: "#0c0c0e",
  ink: "#f4f4f6",
  muted: "#a5a5ad",
  faint: "#7d7d86",
  tick: "#46464d",
  strong: "#f4f4f6",
  onStrong: "#0e0e10",
  red: "#ff4b50",
  redText: "#ff7a7d",
  onRed: "#0e0e10",
  dotLive: "#5c5c66",
  lift: "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 8px 20px rgba(0, 0, 0, 0.3)",
  sheen: "inset 0 20px 24px -18px rgba(255, 255, 255, 0.09), 0 10px 24px rgba(0, 0, 0, 0.32)",
  liftHigh: "inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 14px 32px rgba(0, 0, 0, 0.55)",
};

export const COLORS: Record<ThemeName, Colors> = { light, dark };

const KEY = "fibe-theme";
export const savedTheme = (): ThemeName => {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};
export const saveTheme = (name: ThemeName) => {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // the choice then lasts until the app closes
  }
};

export const ThemeContext = createContext<Colors>(light);
export const useColors = () => useContext(ThemeContext);

/** In a browser, dragging a control would otherwise select the text on it. */
export const NO_SELECT = { userSelect: "none" } as ViewStyle;
