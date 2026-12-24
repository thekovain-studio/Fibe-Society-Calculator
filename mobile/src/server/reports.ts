import * as Crypto from "expo-crypto";
import { VERSION } from "../about";
import { Refusal } from "./link";
import { read, send } from "./session";

/*
 * Problems and questions for Kova. The app gives them to the society's server,
 * and the server makes the ticket. The app never talks to Jira itself.
 */
export const KINDS = ["BUG", "QUESTION", "FEATURE_REQUEST", "OTHER"] as const;
export type Kind = (typeof KINDS)[number];
export const URGENCIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type Urgency = (typeof URGENCIES)[number];
/** Where in the app it happened. The English wording goes into the ticket. */
export const PLACES = ["Loan closure", "Unpaid months", "Charts", "Statement", "Find a member", "All calculators", "Society calendar", "Sign-in and PIN", "Not sure"] as const;
export type Place = (typeof PLACES)[number];

export const LIMITS = { title: [5, 200], what: [10, 5000], picture: 3 * 1024 * 1024 } as const;

export interface Draft {
  kind: Kind;
  urgency: Urgency;
  place: Place;
  title: string;
  what: string;
  /** The same for every try, so a lost answer never makes a second ticket. */
  ref: string;
}
/** A picture the person picked, ready to send. */
export interface Picture {
  name: string;
  type: "image/png" | "image/jpeg";
  /** To show it on the screen. */
  uri: string;
  /** What goes into the form: a Blob, or on the phone something that gives its bytes. */
  part: unknown;
}

const KEY = "fibe-report";
const pick = <V,>(x: unknown, from: readonly V[], usual: V) => (from.includes(x as V) ? (x as V) : usual);
export const blankDraft = (): Draft => ({ kind: "BUG", urgency: "MEDIUM", place: "Not sure", title: "", what: "", ref: Crypto.randomUUID() });
export const readDraftReport = (): Draft => {
  const blank = blankDraft();
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!x?.ref) return blank;
    return {
      kind: pick(x.kind, KINDS, blank.kind),
      urgency: pick(x.urgency, URGENCIES, blank.urgency),
      place: pick(x.place, PLACES, blank.place),
      title: String(x.title ?? ""),
      what: String(x.what ?? ""),
      ref: String(x.ref),
    };
  } catch {
    return blank;
  }
};
export const keepDraftReport = (draft: Draft) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // it then lasts until the screen closes
  }
};
export const eraseReport = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was kept then
  }
};

export const canSend = ({ title, what }: Draft) => title.trim().length >= LIMITS.title[0] && what.trim().length >= LIMITS.what[0];

/** Only a PNG or JPEG is accepted, whatever the file is called. */
export const pictureType = (start: Uint8Array): Picture["type"] | null =>
  start[0] === 0x89 && start[1] === 0x50 && start[2] === 0x4e && start[3] === 0x47 ? "image/png" : start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff ? "image/jpeg" : null;

const SENDING = 60_000;
/** Gives the ticket's number. */
export const sendReport = async (draft: Draft, picture: Picture | null, phone: string): Promise<string> => {
  const form = new FormData();
  const fields = {
    clientRef: draft.ref,
    queryType: draft.kind,
    priority: draft.urgency,
    subject: draft.title.trim(),
    description: draft.what.trim(),
    module: draft.place,
    appVersion: VERSION,
    clientInfo: phone,
  };
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  if (picture) form.append("screenshot", picture.part as Blob);
  const x = (await send("staff-app/reports", form, SENDING)) as { ticketNo?: unknown } | null;
  if (typeof x?.ticketNo !== "string" || !x.ticketNo) throw new Refusal(502, "NOT_UNDERSTOOD");
  return x.ticketNo;
};

export type Standing = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
const STANDINGS: readonly Standing[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
export interface Report {
  id: number;
  ticket: string;
  title: string;
  what: string;
  kind: string;
  standing: Standing;
  /** Such as FSCS-12. Empty until the server has made the ticket. */
  jira: string;
  at: string;
}
type Raw = Record<string, unknown>;
const list = (x: unknown): Raw[] => {
  if (!Array.isArray(x)) throw new Refusal(502, "NOT_UNDERSTOOD");
  return x.filter((v) => v && typeof v === "object");
};
const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");

export const readReports = async (signal?: AbortSignal): Promise<Report[]> =>
  list(await read("staff-app/reports", { signal }))
    .filter((x) => Number(x.id))
    .map((x) => ({
      id: Number(x.id),
      ticket: text(x.ticketNo) || `SQ-${text(x.id).padStart(5, "0")}`,
      title: text(x.subject),
      what: text(x.description),
      kind: text(x.queryType),
      standing: pick(x.status, STANDINGS, "OPEN"),
      jira: text(x.jiraKey),
      at: text(x.createdAt),
    }));

export interface Move {
  standing: Standing;
  at: string;
}
export const readMoves = async (id: number, signal?: AbortSignal): Promise<Move[]> =>
  list(await read(`staff-app/reports/${id}/history`, { signal })).map((x) => ({ standing: pick(x.status, STANDINGS, "OPEN"), at: text(x.changedAt) }));
