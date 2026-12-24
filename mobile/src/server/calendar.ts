import { Refusal } from "./link";
import { read } from "./session";

/** The society's calendar: holidays and events. The app only shows it; it changes no date in any calculation. */
export type EventKind = "HOLIDAY" | "DIVIDEND" | "MEETING" | "AUDIT" | "CAMP" | "OTHER";
export const EVENT_NAMES: Record<EventKind, string> = { HOLIDAY: "Holiday", DIVIDEND: "Dividend", MEETING: "Meeting", AUDIT: "Audit", CAMP: "Camp", OTHER: "Event" };

export interface SocietyEvent {
  id: number;
  title: string;
  from: string;
  to: string;
  kind: EventKind;
  message: string;
  /** For staff only. */
  note: string;
}
/** One answer of the server, and when it was read. */
export interface Page {
  at: string;
  events: SocietyEvent[];
}

const day = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 10) : "");
const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x).trim() : "");
export const eventsFrom = (answer: unknown): SocietyEvent[] => {
  if (!Array.isArray(answer)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return answer
    .map((x) => ({
      id: Number(text(x?.id)),
      title: text(x?.title),
      from: day(x?.startDate),
      to: day(x?.endDate) || day(x?.startDate),
      kind: (Object.hasOwn(EVENT_NAMES, text(x?.type)) ? x.type : "OTHER") as EventKind,
      message: text(x?.message),
      note: text(x?.internalNote),
    }))
    .filter((x) => x.id && x.title && x.from)
    .sort((a, b) => a.from.localeCompare(b.from) || a.id - b.id);
};

/** What was read last, so the calendar also opens away from the office. */
const KEY = "fibe-calendar";
const MOST = 14;
const readKept = (): Record<string, Page> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
export const keptPage = (page: string): Page | null => readKept()[page] ?? null;
export const eraseCalendar = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was kept then
  }
};

export const monthPage = (month: number) => `month?year=${Math.floor(month / 12)}&month=${(month % 12) + 1}`;
/** Half a year ahead, as on the desktop. */
export const COMING = "upcoming?days=180";
export const holidayPage = (year: number) => `holidays?year=${year}`;

export const readCalendar = async (page: string, signal?: AbortSignal): Promise<Page> => {
  const fresh = { at: new Date().toISOString(), events: eventsFrom(await read(`staff-app/calendar/${page}`, { signal })) };
  if (signal?.aborted) return fresh;
  const { [page]: _, ...rest } = readKept();
  try {
    // The oldest ones go first.
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(rest).slice(1 - MOST), [page, fresh]])));
  } catch {
    // it is then read again the next time
  }
  return fresh;
};

const DAY = 86_400_000;
const at = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const daysUntil = (date: string, now: string) => Math.round((at(date) - at(now)) / DAY);
export const isOn = (event: SocietyEvent, date: string) => event.from <= date && date <= event.to;
