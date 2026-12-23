import type { ReactNode } from "react";
import { Text, type StyleProp, type TextProps, type TextStyle } from "react-native";
import { getLang } from "../i18n";
import { money } from "../loanEngine";
import { useColors, type Colors } from "./theme";

export const FONT = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold" };
export type Weight = keyof typeof FONT;

interface Props extends Omit<TextProps, "style"> {
  size?: number;
  weight?: Weight;
  color?: keyof Colors;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
}

/** Larger text sits tighter. Hindi keeps its natural spacing, or joined letters break. */
const spacing = (size: number) =>
  getLang() === "hi" || size < 15 ? 0 : -size * (size >= 30 ? 0.04 : 0.02);

export const T = ({ size = 14, weight = 400, color = "ink", center, style, ...rest }: Props) => {
  const c = useColors();
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        {
          fontFamily: FONT[weight],
          fontSize: size,
          lineHeight: Math.round(size * (size >= 30 ? 1.2 : 1.4)),
          letterSpacing: spacing(size),
          color: c[color],
          textAlign: center ? "center" : undefined,
        },
        style,
      ]}
    />
  );
};

/** An amount in rupees. Paise are set smaller and grey, and left out when there are none. */
export const Money = ({ value, size = 14, weight = 500, ...rest }: Props & { value: number }) => {
  const c = useColors();
  const [rupees, paise] = money(value).split(".");
  return (
    <T
      size={size}
      weight={weight}
      numberOfLines={1}
      adjustsFontSizeToFit={size >= 30}
      {...rest}
      style={[{ fontVariant: ["tabular-nums"], letterSpacing: size >= 15 ? -size * 0.03 : 0 }, rest.style]}
    >
      {rupees}
      {paise !== "00" && (
        <Text style={{ fontSize: size * 0.75, color: size >= 30 ? c.faint : undefined }}>.{paise}</Text>
      )}
    </T>
  );
};
