import { View } from "react-native";
import { T } from "./Text";
import { useColors } from "./theme";

export const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  // Whole letters, so Hindi keeps its vowel signs out and nothing is cut in half.
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : ""].map((w) => [...(w ?? "")][0] ?? "");
  return letters.join("").toUpperCase() || "?";
};

export const Initials = ({ name, size = 44 }: { name: string; size?: number }) => {
  const c = useColors();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: c.strong }}>
      <T size={Math.round(size * 0.36)} weight={600} color="onStrong" maxFontSizeMultiplier={1}>
        {initialsOf(name)}
      </T>
    </View>
  );
};
