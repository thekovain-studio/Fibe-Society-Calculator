import "./storage";
import { HINDI } from "./hindi";
import { monthIndex } from "./loanEngine";

export type Lang = "en" | "hi";

const KEY = "fibe-lang";
let lang: Lang = "en";
try {
  if (localStorage.getItem(KEY) === "hi") lang = "hi";
} catch {
  // storage can fail; English is used
}

/** English texts shown in Hindi mode without a translation. Tests check it stays empty. */
export const untranslated = new Set<string>();

export const getLang = () => lang;
export const setLang = (next: Lang) => {
  lang = next;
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

// Kept here so every phone shows the same names.
const MONTHS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  hi: ["जन॰", "फ़र॰", "मार्च", "अप्रैल", "मई", "जून", "जुल॰", "अग॰", "सित॰", "अक्तू॰", "नव॰", "दिस॰"],
};
const WEEKDAYS: Record<Lang, string[]> = {
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  hi: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
};

export const weekdays = () => WEEKDAYS[lang];
export const monthName = (month: number) => MONTHS[lang][month];
export const monthYear = (index: number, of: Lang = lang) =>
  `${MONTHS[of][index % 12]} ${Math.floor(index / 12)}`;
export const longDate = (value: string, of: Lang = lang) =>
  `${Number(value.slice(8))} ${monthYear(monthIndex(value), of)}`;
