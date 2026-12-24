import { View } from "react-native";
import { useColors } from "./theme";

const TICKS = 40;
/** How much of something there is, in the app's own tick marks. The figures always stand beside it. */
export const Meter = ({ part, alert }: { part: number; alert?: boolean }) => {
  const c = useColors();
  const full = Math.round(Math.min(1, Math.max(0, part)) * TICKS);
  return (
    <View aria-hidden style={{ flexDirection: "row", justifyContent: "space-between", height: 14 }}>
      {Array.from({ length: TICKS }, (_, i) => (
        <View key={i} style={{ width: 3, borderRadius: 2, backgroundColor: i < full ? (alert ? c.red : c.strong) : c.tick }} />
      ))}
    </View>
  );
};
