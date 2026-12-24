import { VERSION } from "../about";

/**
 * How the app talks to the society's server. Always encrypted: the phone itself
 * refuses a server without a certificate from Kova. Only a developer's copy may
 * also use the practice server in `tools/`, which holds made-up members.
 */
const REAL = { scheme: "https", port: 3443 };
const PRACTICE = { scheme: "http", port: 3901 };
export const linksFor = (developing: boolean) => (developing ? [REAL, PRACTICE] : [REAL]);
export const LINKS = linksFor(__DEV__);
export const isPractice = (base: string) => base.startsWith("http:");
/** A stored address is used again only if this copy of the app may use it. */
export const mayUse = (base: string) => LINKS.some((x) => base.startsWith(`${x.scheme}://`) && base.endsWith(`:${x.port}`));

const PATH = "/api/v1/";
const PATIENCE = 12_000;

/** Why something could not be done. Status 0 means the server did not answer. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code = "",
    message = ""
  ) {
    super(message);
  }
}

export interface Ask {
  /** A form can also carry a picture. Anything else goes as JSON. */
  body?: object | FormData;
  token?: string;
  /** The secret this phone got when it was approved. */
  phone?: string;
  patience?: number;
  signal?: AbortSignal;
}

export const ask = async (base: string, path: string, { body, token, phone, patience = PATIENCE, signal }: Ask = {}): Promise<unknown> => {
  const stop = new AbortController();
  const give = () => stop.abort();
  const timer = setTimeout(give, patience);
  signal?.addEventListener("abort", give);
  if (signal?.aborted) give();
  try {
    const answer = await fetch(base + PATH + path, {
      method: body ? "POST" : "GET",
      signal: stop.signal,
      headers: {
        Accept: "application/json",
        "X-App-Version": VERSION,
        ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(phone && { "X-Staff-Phone": phone }),
      },
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    });
    const content = await answer.json().catch(() => null);
    if (!answer.ok) throw new Refusal(answer.status, String(content?.code ?? ""), String(content?.message ?? ""));
    // The main system wraps every answer the same way.
    if (content?.success !== true || !("data" in content)) throw new Refusal(502, "NOT_UNDERSTOOD");
    return content.data;
  } catch (e) {
    throw e instanceof Refusal ? e : new Refusal(0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", give);
  }
};

export interface Server {
  id: string;
  /** The society's name. */
  name: string;
  /** Such as https://192.168.1.10:3443 */
  base: string;
  /** The society's choice of how long the app stays unlocked, in minutes. 0 asks every time. */
  lockMinutes?: number;
}
export interface Found extends Server {
  /** This app is too old for the server. */
  tooOld: boolean;
}

const older = (mine: string, least: string) => {
  const [a, b] = [mine, least].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  return false;
};

/** Asks one address whether it is the society's server. */
export const hello = async (base: string, patience?: number, signal?: AbortSignal): Promise<Found> => {
  const x = (await ask(base, "staff-app/hello", { patience, signal })) as Record<string, unknown> | null;
  if (typeof x?.serverId !== "string" || !x.serverId) throw new Refusal(502, "NOT_UNDERSTOOD");
  // The name can be missing when the server has a problem with its database. Its ID still tells which one it is.
  const name = typeof x.societyName === "string" && x.societyName ? x.societyName : x.serverId;
  const lock = x.appLockMinutes;
  const lockMinutes = typeof lock === "number" && Number.isInteger(lock) && lock >= 0 && lock <= 1440 ? lock : undefined;
  return { id: x.serverId, name, base, lockMinutes, tooOld: typeof x.oldestAppVersion === "string" && older(VERSION, x.oldestAppVersion) };
};
