import { hello, LINKS, type Found } from "./link";
import { officeAddress } from "./net";

/** Many at once, so a whole office network takes a few seconds. */
const AT_ONCE = 48;
const PATIENCE = 1500;

const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const isAddress = (text: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(text) && text.split(".").every((n) => Number(n) <= 255);
/** An address inside an office. Passwords are never sent anywhere else. */
export const isOfficeAddress = (text: string) => isAddress(text) && PRIVATE.test(text);

/** Every address that shares the phone's network, the phone itself left out. */
export const neighbours = (own: string) => {
  const front = own.slice(0, own.lastIndexOf(".") + 1);
  return Array.from({ length: 254 }, (_, i) => `${front}${i + 1}`).filter((x) => x !== own);
};

export type SearchResult = { wifi: boolean; found: Found[] };

/**
 * Looks for the society's server by asking each address on the office Wi-Fi.
 * `onStep` tells how far it is, from 0 to 1.
 */
export const search = async ({ onStep, signal }: { onStep?: (done: number) => void; signal?: AbortSignal } = {}): Promise<SearchResult> => {
  const own = await officeAddress();
  if (!own || !(isOfficeAddress(own) || own === "127.0.0.1")) return { wifi: false, found: [] };
  const hosts = own === "127.0.0.1" ? [own] : neighbours(own);
  const bases = LINKS.flatMap((link) => hosts.map((host) => `${link.scheme}://${host}:${link.port}`));
  const found = new Map<string, Found>();
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < bases.length && !signal?.aborted) {
      const base = bases[next++];
      try {
        const server = await hello(base, PATIENCE, signal);
        // A server can have two addresses. It still counts as one.
        if (!found.has(server.id)) found.set(server.id, server);
      } catch {
        // nobody there, or not the society's server
      }
      onStep?.(++done / bases.length);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return { wifi: true, found: [...found.values()] };
};

/** Asks one typed address. */
export const tryAddress = async (host: string, signal?: AbortSignal): Promise<Found | null> => {
  for (const link of LINKS) {
    try {
      return await hello(`${link.scheme}://${host}:${link.port}`, 4000, signal);
    } catch {
      // the next way, if there is one
    }
  }
  return null;
};
