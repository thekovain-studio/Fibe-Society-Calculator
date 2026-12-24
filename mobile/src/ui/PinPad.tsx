import { useRef, useState } from "react";
import { View } from "react-native";
import { t } from "../i18n";
import { feel } from "./feel";
import { Icon } from "./Icon";
import { Press } from "./controls";
import { T } from "./Text";
import { useColors } from "./theme";

const LENGTH = 4;

/** Four digits, checked as soon as the last one is in. `onPin` returns what went wrong, if anything. */
export const PinPad = ({
  title,
  onPin,
}: {
  title: string;
  onPin: (pin: string) => Promise<string | void>;
}) => {
  const c = useColors();
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  // Kept in a ref so quick taps are never lost between renders.
  const pin = useRef("");
  const busy = useRef(false);

  const press = async (digit: string) => {
    if (busy.current) return;
    pin.current += digit;
    setCount(pin.current.length);
    setError("");
    if (pin.current.length < LENGTH) return;
    busy.current = true;
    let problem: string | void;
    try {
      problem = await onPin(pin.current);
    } catch {
      problem = t("Could not save. The phone's storage may be full");
    }
    pin.current = "";
    busy.current = false;
    setCount(0);
    setError(problem || "");
    feel(problem ? "wrong" : "done");
  };
  const erase = () => {
    if (busy.current) return;
    pin.current = pin.current.slice(0, -1);
    setCount(pin.current.length);
  };

  const key = (digit: string) => (
    <Press
      key={digit}
      aria-label={digit}
      onPress={() => press(digit)}
      style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.raised,
        boxShadow: c.lift,
      }}
    >
      <T size={20} weight={500}>
        {digit}
      </T>
    </Press>
  );

  return (
    <View style={{ alignItems: "center" }}>
      <T size={18} weight={600} role="heading">
        {title}
      </T>
      <View
        accessible
        aria-label={t("{n} of 4 digits entered", { n: count })}
        style={{ flexDirection: "row", gap: 14, marginTop: 16, marginBottom: 8 }}
      >
        {Array.from({ length: LENGTH }, (_, i) => (
          <View
            key={i}
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              borderWidth: 1.5,
              borderColor: i < count ? c.ink : c.faint,
              backgroundColor: i < count ? c.ink : undefined,
            }}
          />
        ))}
      </View>
      <T role="alert" color="redText" center style={{ minHeight: 20, marginBottom: 8 }}>
        {error}
      </T>
      <View style={{ gap: 10 }}>
        {["123", "456", "789"].map((row) => (
          <View key={row} style={{ flexDirection: "row", gap: 18 }}>
            {[...row].map(key)}
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 18 }}>
          <View style={{ width: 56 }} />
          {key("0")}
          <Press
            aria-label={t("Erase digit")}
            onPress={erase}
            style={{ width: 56, height: 56, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="back" />
          </Press>
        </View>
      </View>
    </View>
  );
};
