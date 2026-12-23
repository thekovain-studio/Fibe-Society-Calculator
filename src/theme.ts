import { matchStatusBar } from "./statusBar";

export type Theme = "light" | "dark";
const KEY = "fibe-theme";

export const savedTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(KEY);
    // "midnight" is what earlier versions saved for the dark look.
    return saved === "dark" || saved === "midnight" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export const applyTheme = (theme: Theme): void => {
  document.documentElement.dataset.theme = theme;
  const page = theme === "dark" ? "#111113" : "#ececee";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", page);
  matchStatusBar(theme === "dark", page);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage can be blocked; the choice then lasts until the app closes
  }
};
