import { deleteSecret, readSecret, writeSecret } from "../secret";
import { VERSION } from "../about";
import { featuresFrom, type Feature } from "./desk";
import { ask, hello, mayUse, Refusal, type Server } from "./link";
import { officeAddress } from "./net";
import { search } from "./search";

/*
 * Who is signed in, and where. Everything here lives in the phone's protected
 * store. The password is never kept.
 */
const SERVER = "fibe-server";
const PHONE = "fibe-phone";
const SESSION = "fibe-session";
const DAY = 86_400_000;
/** The password is asked for again after this long. The server has the same rule. */
const UNUSED = 7 * DAY;
const LONGEST = 30 * DAY;

export interface Session {
  username: string;
  name: string;
  /** As the society's server calls it. */
  role?: string;
  email?: string;
  /** What the user's rights on the desktop allow. Not there when the server did not say. */
  can?: Feature[];
  /** Works once; each use brings the next one. */
  refresh: string;
  /** Opens the server's pages until `accessUntil`. Kept, so opening the app seldom needs a renewal. */
  access?: string;
  accessUntil?: number;
  signedInAt: number;
  usedAt: number;
}

const readJson = <V>(key: string): V | null => {
  try {
    return JSON.parse(readSecret(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => writeSecret(key, JSON.stringify(value));

export const readServer = () => {
  const server = readJson<Server>(SERVER);
  return server?.id && mayUse(server.base) ? server : null;
};
export const readPhone = () => readJson<string>(PHONE);
/** The day the password is asked for again at the latest, however often the app is used. */
export const passwordDue = (s: Session) => new Date(s.signedInAt + LONGEST);
export const readSession = (): Session | null => {
  const s = readJson<Session>(SESSION);
  if (!s?.refresh) return null;
  const now = Date.now();
  return now - s.usedAt > UNUSED || now - s.signedInAt > LONGEST ? null : s;
};
/** Only hides what would be refused anyway: the server decides. */
export const mayOpen = (s: Session | null, feature: Feature) => !s?.can || s.can.includes(feature);
/** A session is stored, even if it is too old to be used. */
export const hadSession = () => readJson<Session>(SESSION) !== null;

let renewing: Promise<string> | null = null;
/** The server was seen at its address since the app opened. */
let seen = false;

export const forgetSession = async () => {
  await deleteSecret(SESSION);
};
export const forgetPhone = async () => {
  await forgetSession();
  await deleteSecret(PHONE);
};
export const forgetServer = async () => {
  await forgetPhone();
  await deleteSecret(SERVER);
  seen = false;
};

export const keepServer = ({ id, name, base, lockMinutes }: Server) => {
  write(SERVER, { id, name, base, lockMinutes });
  seen = true;
};

/** "near" searches only on the network the server was last seen on, so the app asks nobody in someone's home. */
export type Look = boolean | "near";
const mayLook = async (look: Look, base: string) => {
  if (look !== "near") return look;
  const front = (host: string) => host.slice(0, host.lastIndexOf(".") + 1);
  const own = await officeAddress().catch(() => null);
  return !!own && front(own) === front(base.replace(/^\w+:\/\//, "").replace(/:\d+$/, ""));
};

/** Several pages can open at once. They share one question to the server's address. */
let knocking: ReturnType<typeof hello> | null = null;
const knock = (base: string) => (knocking ??= hello(base, 4000).finally(() => (knocking = null)));

/** Makes sure the known server, and no other, is at its address. `look` searches the network if it has moved. */
export const reach = async (look: Look): Promise<Server> => {
  const server = readServer();
  if (!server) throw new Refusal(0);
  if (seen) return server;
  const there = await knock(server.base).catch(() => null);
  if (there?.tooOld && there.id === server.id) throw new Refusal(426, "APP_TOO_OLD");
  if (there?.id === server.id) {
    keepServer(there);
    return there;
  }
  const moved = (await mayLook(look, server.base)) ? (await search()).found.filter((x) => x.id === server.id) : [];
  if (!moved.length) throw new Refusal(0);
  if (moved[0].tooOld) throw new Refusal(426, "APP_TOO_OLD");
  keepServer(moved[0]);
  return moved[0];
};

/** Gives the administrator's one-time code. The server then knows this phone. */
export const approvePhone = async (code: string, phoneName: string) => {
  const { base } = await reach(true);
  const x = (await ask(base, "staff-app/pair", { body: { code, phoneName, appVersion: VERSION } })) as { phoneSecret?: unknown };
  if (typeof x?.phoneSecret !== "string" || !x.phoneSecret) throw new Refusal(502, "NOT_UNDERSTOOD");
  write(PHONE, x.phoneSecret);
};

interface Tokens {
  accessToken?: unknown;
  /** In seconds. */
  expiresIn?: unknown;
  refreshToken?: unknown;
  user?: { username?: unknown; fullName?: unknown; role?: unknown; email?: unknown; allowedActions?: unknown };
}
const word = (x: unknown) => (typeof x === "string" ? x.trim() : "");
/** Comes with the sign-in and with every renewal, so a changed name or role shows up by itself. */
const personOf = ({ user }: Tokens, before?: Session) => {
  const username = word(user?.username) || before?.username || "";
  return {
    username,
    name: word(user?.fullName) || before?.name || username,
    role: word(user?.role) || before?.role,
    email: word(user?.email) || before?.email,
    can: featuresFrom(user?.allowedActions) ?? before?.can,
  };
};
/** A minute is left out, so a token never runs out on its way to the server. */
const accessOf = (x: Tokens, now: number) => ({ access: String(x.accessToken), accessUntil: now + Math.max(0, (Number(x.expiresIn) || 300) - 60) * 1000 });
const startSession = (x: Tokens) => {
  if (typeof x?.accessToken !== "string" || typeof x.refreshToken !== "string") throw new Refusal(502, "NOT_UNDERSTOOD");
  const now = Date.now();
  write(SESSION, { ...personOf(x), refresh: x.refreshToken, ...accessOf(x, now), signedInAt: now, usedAt: now });
};

export type SignIn = { next: "in" } | { next: "code"; challenge: string } | { next: "enrol" };

export const signIn = async (username: string, password: string): Promise<SignIn> => {
  const { base } = await reach(true);
  const x = (await ask(base, "auth/login", { body: { username, password }, phone: readPhone() ?? undefined })) as Tokens & {
    requires2fa?: boolean;
    requires2faEnrol?: boolean;
    challengeToken?: string;
  };
  if (x?.requires2faEnrol) return { next: "enrol" };
  if (x?.requires2fa) return { next: "code", challenge: String(x.challengeToken) };
  startSession(x);
  return { next: "in" };
};

export const giveCode = async (challengeToken: string, code: string) => {
  const { base } = await reach(true);
  startSession((await ask(base, "auth/2fa/login/verify", { body: { challengeToken, code }, phone: readPhone() ?? undefined })) as Tokens);
};

/** Giving up on a renewal that did arrive would end the session, so it gets more time. */
const RENEWAL = 40_000;
/** A renewal works once and using it twice ends the session, so everyone waits for the same one. */
const renew = (base: string): Promise<string> => {
  renewing ??= (async () => {
    const session = readSession();
    if (!session) throw new Refusal(401, "SESSION_OVER");
    const x = (await ask(base, "auth/refresh", { body: { refreshToken: session.refresh }, phone: readPhone() ?? undefined, patience: RENEWAL }).catch((e: Refusal) => {
      throw e.status === 401 ? new Refusal(401, "SESSION_OVER") : e;
    })) as Tokens;
    if (typeof x?.accessToken !== "string" || typeof x.refreshToken !== "string") throw new Refusal(502, "NOT_UNDERSTOOD");
    // Signing out in the meantime wins.
    if (readSession()?.refresh !== session.refresh) throw new Refusal(401, "SESSION_OVER");
    write(SESSION, { ...session, ...personOf(x, session), refresh: x.refreshToken, ...accessOf(x, Date.now()), usedAt: Date.now() });
    return x.accessToken;
  })().finally(() => (renewing = null));
  return renewing;
};

/** Reads one of the staff app's pages as the person who is signed in. */
export const read = (path: string, { look = true, signal }: { look?: Look; signal?: AbortSignal } = {}) => talk(path, look, { signal });

/** Gives the server something. It is not sent again by itself: the person decides. */
export const send = (path: string, body: FormData, patience: number) => talk(path, true, { body, patience });

const talk = async (path: string, look: Look, what: { signal?: AbortSignal; body?: FormData; patience?: number }): Promise<unknown> => {
  const { signal } = what;
  const once = async () => {
    const { base } = await reach(look);
    const phone = readPhone() ?? undefined;
    const session = readSession();
    if (!session) throw new Refusal(401, "SESSION_OVER");
    const token = session.access && Date.now() < (session.accessUntil ?? 0) ? session.access : await renew(base);
    try {
      return await ask(base, path, { token, phone, ...what });
    } catch (e) {
      if (!(e instanceof Refusal) || e.status !== 401 || isPhoneRefused(e)) throw e;
      // Someone else may have renewed it in the meantime.
      const newer = readSession()?.access;
      return ask(base, path, { token: newer && newer !== token ? newer : await renew(base), phone, ...what });
    }
  };
  try {
    return await once();
  } catch (e) {
    if (!(e instanceof Refusal) || e.status || signal?.aborted || !seen) throw e;
    // It answered before and does not now. It may have a new address.
    seen = false;
    if (what.body) throw e;
    return once();
  }
};

export const isPhoneRefused = (e: Refusal) => e.code === "PHONE_NOT_APPROVED" || e.code === "PHONE_BLOCKED";

/** Signs out on the server too when it can be reached, and always on the phone. */
export const signOut = async () => {
  const session = readSession();
  const server = readServer();
  const phone = readPhone() ?? undefined;
  const token = session?.access && Date.now() < (session.accessUntil ?? 0) ? session.access : null;
  await forgetSession();
  if (!session || !server) return;
  try {
    if (token) await ask(server.base, "auth/logout", { body: {}, token, phone, patience: 4000 });
    else {
      const x = (await ask(server.base, "auth/refresh", { body: { refreshToken: session.refresh }, phone, patience: 4000 })) as Tokens;
      await ask(server.base, "auth/logout", { body: {}, token: String(x.accessToken), phone, patience: 4000 });
    }
  } catch {
    // The phone has forgotten the session; the server ends it by itself later.
  }
};

/** After a while in the background the phone may be on another network. */
export const lookAgain = () => {
  seen = false;
};

/** Tests start as a freshly opened app. */
export const reopen = () => {
  knocking = null;
  renewing = null;
  seen = false;
};
