/** The name in the app, the privacy policy and under the icon (app.json has it too). */
export const APP_NAME = "Society Desk";
/** Google allows 30 letters for the store's title. This is 29. */
export const STORE_TITLE = "Society Desk: Co-op Staff App";
/** Also in app.json and package.json. What changed goes into news.ts. */
export const VERSION = "1.1";
/** Whether one version came before another. 1.9 comes before 1.10. */
export const older = (mine: string, least: string) => {
  const [a, b] = [mine, least].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  return false;
};
export const PUBLISHER = "Kova Studios";
/**
 * Where people can ask about their privacy. Google Play needs this in the
 * policy. After changing it, run `npm run policy` and put the page online again.
 */
export const CONTACT_EMAIL = "";
