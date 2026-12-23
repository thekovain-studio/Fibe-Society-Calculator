/**
 * A PIN that must be entered before the loans are shown. It keeps other people
 * holding the phone out; it does not encrypt what is stored.
 */
const KEY = "fibe-lock";
const FREE_TRIES = 5;
const WAIT_SECONDS = 30;

interface Lock {
  salt: string;
  hash: string;
  wrong: number;
  /** No tries are accepted before this time, in milliseconds. */
  until: number;
}

const toHex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

const hashPin = async (pin: string, salt: string): Promise<string> => {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: text.encode(salt), iterations: 100_000 },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
};

const readLock = (): Lock | null => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && typeof v.hash === "string" && typeof v.salt === "string" ? v : null;
  } catch {
    return null;
  }
};
const writeLock = (lock: Lock) => localStorage.setItem(KEY, JSON.stringify(lock));

/** Hashing needs a secure page, which the installed app always is. */
export const canLock = () => typeof crypto !== "undefined" && !!crypto.subtle;
export const hasPin = () => readLock() !== null;
export const removePin = () => localStorage.removeItem(KEY);

export const setPin = async (pin: string): Promise<void> => {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  writeLock({ salt, hash: await hashPin(pin, salt), wrong: 0, until: 0 });
};

export type PinResult = { ok: true } | { ok: false; waitSeconds: number };

export const checkPin = async (pin: string): Promise<PinResult> => {
  const lock = readLock();
  if (!lock) return { ok: true };
  const wait = Math.ceil((lock.until - Date.now()) / 1000);
  if (wait > 0) return { ok: false, waitSeconds: wait };
  if ((await hashPin(pin, lock.salt)) === lock.hash) {
    writeLock({ ...lock, wrong: 0, until: 0 });
    return { ok: true };
  }
  const wrong = lock.wrong + 1;
  const waitSeconds = wrong >= FREE_TRIES ? WAIT_SECONDS : 0;
  writeLock({ ...lock, wrong, until: waitSeconds ? Date.now() + waitSeconds * 1000 : 0 });
  return { ok: false, waitSeconds };
};
