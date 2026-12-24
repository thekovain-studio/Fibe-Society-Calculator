import * as Network from "expo-network";
import { Platform } from "react-native";

/** The phone's own address on the Wi-Fi, or null when it is not on one. */
export const officeAddress = async (): Promise<string | null> => {
  try {
    const { type } = await Network.getNetworkStateAsync();
    if (type === Network.NetworkStateType.CELLULAR || type === Network.NetworkStateType.NONE) return null;
    return await Network.getIpAddressAsync();
  } catch {
    return null;
  }
};

/** A name to recognise the phone by in the society's list. */
export const phoneName = () => {
  const { Brand, Model } = Platform.constants as { Brand?: string; Model?: string };
  const name = [Brand, Model].filter(Boolean).join(" ");
  return name ? name[0].toUpperCase() + name.slice(1) : Platform.OS === "ios" ? "iPhone" : "";
};
