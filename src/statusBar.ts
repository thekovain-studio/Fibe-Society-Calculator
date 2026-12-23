import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

/** Matches the phone's own status bar to the app, so its clock and icons stay readable. */
export const matchStatusBar = (dark: boolean, page: string): void => {
  if (!Capacitor.isNativePlatform()) return;
  // Older phones may refuse one of these; the app works the same without it.
  StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: page }).catch(() => {});
};
