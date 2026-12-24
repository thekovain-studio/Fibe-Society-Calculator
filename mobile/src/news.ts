import { older, VERSION } from "./about";
import { tourSeen } from "./tour";

export interface Release {
  version: string;
  /** The day it went out. */
  date: string;
  added?: string[];
  better?: string[];
  fixed?: string[];
  /** What people may worry about, and need not. */
  same?: string[];
}

/** What changed for the people who use the app, newest first. A test stops a new version without a note here. */
export const RELEASES: Release[] = [
  {
    version: "1.1",
    date: "2026-12-25",
    added: ["After every update, this page tells you what changed. You can open it again in Settings"],
    better: [
      "The app uses less battery. The moving background rests when you do not touch the phone",
      "Searching a long list of members is faster",
    ],
    fixed: [
      "Text no longer runs under the phone's clock when you scroll",
      "Dates and amounts that cannot be right are no longer accepted from a backup or the server",
    ],
    same: ["The way every amount is worked out", "Your sign-in, PIN and saved loans stay on this phone"],
  },
];

const KEY = "fibe-news";

export const rememberNews = () => {
  try {
    localStorage.setItem(KEY, VERSION);
  } catch {
    // it is then shown again next time
  }
};

/** The versions that came since the app was last opened. Nothing for someone who has just installed it. */
export const unreadNews = (list = RELEASES): Release[] => {
  try {
    const seen = localStorage.getItem(KEY);
    // Version 1.0 did not note itself down. Whoever saw its tour has used it.
    if (seen === null && !tourSeen()) return [];
    return list.filter((x) => older(seen ?? "1.0", x.version));
  } catch {
    return [];
  }
};
