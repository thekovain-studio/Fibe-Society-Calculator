// The phone's own parts, replaced by simple stand-ins that remember what they were given.
const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, String(value)),
    removeItem: (key: string) => void kept.delete(key),
    clear: () => kept.clear(),
  },
});

jest.mock("expo-sqlite/localStorage/install", () => ({}));
jest.mock("expo-secure-store", () => {
  const secrets = new Map<string, string>();
  return {
    getItem: (key: string) => secrets.get(key) ?? null,
    setItem: (key: string, value: string) => void secrets.set(key, value),
    deleteItemAsync: async (key: string) => void secrets.delete(key),
  };
});
jest.mock("expo-crypto", () => {
  const crypto = jest.requireActual("node:crypto");
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    randomUUID: () => crypto.randomUUID(),
    digestStringAsync: async (_: string, text: string) => crypto.createHash("sha256").update(text).digest("hex"),
  };
});
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("expo-system-ui", () => ({ setBackgroundColorAsync: jest.fn(async () => {}) }));
jest.mock("@expo-google-fonts/inter", () => ({ useFonts: () => [true, null] }));
jest.mock("./src/share", () => ({ shareStatement: jest.fn(async () => {}) }));
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("react-native-safe-area-context/jest/mock").default
);
