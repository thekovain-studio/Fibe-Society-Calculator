import * as Crypto from "expo-crypto";
import { deleteSecret, readSecret, writeSecret } from "./secret";

/**
 * A PIN that must be entered before the loans are shown. It keeps other people
 * holding the phone out; it does not encrypt the loans themselves.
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

const hashPin = (pin: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

const readLock = (): Lock | null => {
  const stored = readSecret(KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
};
const writeLock = (lock: Lock) => writeSecret(KEY, JSON.stringify(lock));

/** When the PIN or the fingerprint was last right. */
const OPENED = "fibe-opened";
/** Used until the society's server says something else. */
export const USUAL_LOCK_MINUTES = 1440;
/** Time in the background after which "every time" asks again. */
const MOMENT = 60_000;

export const hasPin = () => readLock() !== null;
export const removePin = async () => {
  await deleteSecret(OPENED);
  await deleteSecret(KEY);
};
export const noteOpened = () => writeSecret(OPENED, String(Date.now()));

/** Whether the PIN or fingerprint is needed now. `away` is the time in the background, or null when the app just started. */
export const mustUnlock = (minutes = USUAL_LOCK_MINUTES, away: number | null = null): boolean => {
  if (!hasPin()) return false;
  if (!minutes) return away === null || away > MOMENT;
  const since = Date.now() - Number(readSecret(OPENED) || NaN);
  // A clock that was turned back does not keep the app open.
  return !(since >= 0 && since < minutes * 60_000);
};

export const setPin = async (pin: string): Promise<void> => {
  const salt = Crypto.randomUUID();
  writeLock({ salt, hash: await hashPin(pin, salt), wrong: 0, until: 0 });
  noteOpened();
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
