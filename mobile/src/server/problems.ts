import { Refusal } from "./link";
import { isPhoneRefused } from "./session";

/** What went wrong, in plain words. English is the key for the translation. */
export const problemText = (e: unknown, during: "approve" | "signIn" | "code" | "read"): string => {
  if (!(e instanceof Refusal)) return "Something went wrong. Try again";
  if (!e.status) return "The server does not answer. Check that this phone is on the office Wi-Fi";
  if (e.code === "APP_TOO_OLD") return "This app is too old for the server. Update the app first";
  if (isPhoneRefused(e)) return "This phone is not approved any more. Ask an administrator for a new code";
  if (e.status === 429 || /too many/i.test(e.message)) return "Too many tries. Wait 15 minutes and try again";
  if (e.status >= 500) return "The server has a problem. Try again in a moment";
  if (e.code === "MENU_RIGHT_REQUIRED") return "Your user ID may not use this app yet. Ask an administrator to allow it";
  if (e.code === "PHONE_OTHER_USER") return "This phone is approved for another user ID. Sign in with that one, or ask for a new code";
  if (e.code === "OFFICE_ONLY") return "The server answers only on the office Wi-Fi";
  if (/disabled/i.test(e.message)) return "This user ID is switched off. Ask an administrator";
  switch (during) {
    case "approve":
      return "This code is wrong or no longer valid. Ask for a new one";
    case "signIn":
      return e.status === 401 || e.status === 400 ? "Wrong user ID or password" : "The server refused the sign-in";
    case "code":
      return /expired/i.test(e.message)
        ? "That took too long. Sign in again"
        : /already used/i.test(e.message)
          ? "That code was already used. Wait for the next one"
          : "Wrong code";
    default:
      return e.status === 404 ? "Not found on the server" : "The server did not allow this";
  }
};
