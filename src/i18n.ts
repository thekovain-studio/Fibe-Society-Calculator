import { HINDI } from "./hindi";
import { monthKeyFromIndex } from "./loanEngine";

export type Lang = "en" | "hi";

const KEY = "fibe-lang";
let lang: Lang = "en";
try {
  if (localStorage.getItem(KEY) === "hi") lang = "hi";
} catch {
  // storage can be blocked; English is used
}

/** English texts shown in Hindi mode without a translation. Tests check it stays empty. */
export const untranslated = new Set<string>();

export const getLang = () => lang;
export const setLang = (next: Lang) => {
  lang = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // the choice then lasts until the app closes
  }
};

/** The text in the chosen language. English is the key; {name} is filled from `values`. */
export const t = (english: string, values: Record<string, string | number> = {}): string => {
  let text = english;
  if (lang === "hi") {
    if (english in HINDI) text = HINDI[english];
    else untranslated.add(english);
  }
  return text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
};

const locale = (of: Lang) => (of === "hi" ? "hi-IN-u-nu-latn" : "en-IN");

const format = (date: Date, options: Intl.DateTimeFormatOptions, of: Lang) =>
  date.toLocaleDateString(locale(of), options);

const parse = (value: string) => {
  const [y, m, d = 1] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const longDate = (value: string, of: Lang = lang) =>
  format(parse(value), { day: "numeric", month: "short", year: "numeric" }, of);
export const monthName = (month: number) => format(new Date(2026, month, 1), { month: "short" }, lang);
export const monthYear = (index: number) =>
  format(parse(monthKeyFromIndex(index)), { month: "short", year: "numeric" }, lang);
