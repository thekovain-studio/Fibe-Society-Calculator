/** Browser preview only: a browser has no fingerprint reader for the app. */
export const canUseFinger = () => false;
export const fingerOn = () => false;
export const turnFingerOn = async (_prompt: string): Promise<boolean> => false;
export const turnFingerOff = async () => {};
export type FingerResult = "yes" | "no" | "changed";
export const askFinger = async (_prompt: string): Promise<FingerResult> => "no";
