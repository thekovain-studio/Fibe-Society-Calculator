/** Every number in a value, however deep. */
export const badNumber = (x: unknown, at = ""): string | null => {
  if (typeof x === "number") return Number.isFinite(x) ? null : `${at}=${x}`;
  if (typeof x === "string") return /NaN|undefined|Infinity|\[object/.test(x) ? `${at}=${x}` : null;
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { const b = badNumber(v, `${at}.${k}`); if (b) return b; }
  return null;
};
