import * as SecureStore from "expo-secure-store";

/** The phone's own protected store, encrypted with a key held by the phone. */
export const readSecret = (key: string) => SecureStore.getItem(key);
export const writeSecret = (key: string, value: string) => SecureStore.setItem(key, value);
export const deleteSecret = (key: string) => SecureStore.deleteItemAsync(key);
