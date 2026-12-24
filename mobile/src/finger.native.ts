import * as SecureStore from "expo-secure-store";

/*
 * Opens the app with a fingerprint. The phone checks the finger; the app never
 * sees it. A small key is stored that the phone gives out only after a correct
 * finger, and destroys when the fingerprints on the phone change.
 */
const ON = "fibe-finger";
const KEY = "fibe-finger-key";
export type FingerResult = "yes" | "no" | "changed";

/** The phone has a safe enough reader and at least one finger is set up. */
export const canUseFinger = () => {
  try {
    return SecureStore.canUseBiometricAuthentication();
  } catch {
    return false;
  }
};
export const fingerOn = () => SecureStore.getItem(ON) === "on";

/** Asks for the finger once. False when it was cancelled or not recognised. */
export const turnFingerOn = async (prompt: string): Promise<boolean> => {
  try {
    await SecureStore.setItemAsync(KEY, "open", { requireAuthentication: true, authenticationPrompt: prompt });
    SecureStore.setItem(ON, "on");
    return true;
  } catch {
    return false;
  }
};
export const turnFingerOff = async () => {
  await SecureStore.deleteItemAsync(ON);
  await SecureStore.deleteItemAsync(KEY);
};
export const askFinger = async (prompt: string): Promise<FingerResult> => {
  try {
    const key = await SecureStore.getItemAsync(KEY, { requireAuthentication: true, authenticationPrompt: prompt });
    return key === "open" ? "yes" : "changed";
  } catch {
    return "no";
  }
};
