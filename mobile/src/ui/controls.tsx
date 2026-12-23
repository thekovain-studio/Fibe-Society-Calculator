import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { t } from "../i18n";
import { groupDigits } from "../loanEngine";
import { Icon, type IconName } from "./Icon";
import { FONT, T } from "./Text";
import { useColors } from "./theme";

/** True when the phone asks for less movement. */
export const useStill = () => {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => live && setStill(on));
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  return still;
};

/** Anything that can be pressed gives a little under the finger. */
export const Press = ({
  style,
  ...rest
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) => (
  <Pressable
    role="button"
    {...rest}
    style={({ pressed }) => [style, pressed && { transform: [{ scale: 0.96 }] }]}
  />
);

export const Card = ({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) => {
  const c = useColors();
  return (
    <View style={[{ padding: 14, borderRadius: 20, backgroundColor: c.card, boxShadow: c.lift }, style]}>
      {children}
    </View>
  );
};

export const Section = ({
  title,
  note,
  action,
  children,
}: {
  title?: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <View style={{ gap: 8, marginTop: 12 }}>
    {title && (
      <View style={{ paddingHorizontal: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <T size={15} weight={600} role="heading" style={{ flexShrink: 1 }}>
            {title}
          </T>
          {action}
        </View>
        {note && (
          <T size={12} color="muted">
            {note}
          </T>
        )}
      </View>
    )}
    {children}
  </View>
);

export const Round = ({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => {
  const c = useColors();
  return (
    <Press
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.raised,
        boxShadow: disabled ? undefined : c.lift,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Icon name={icon} />
    </Press>
  );
};

export const Button = ({
  label,
  icon,
  kind = "plain",
  onPress,
}: {
  label: string;
  icon?: IconName;
  kind?: "main" | "plain" | "danger";
  onPress: () => void;
}) => {
  const c = useColors();
  const main = kind === "main";
  return (
    <Press
      onPress={onPress}
      style={{
        flexGrow: 1,
        flexBasis: 136,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        minHeight: 44,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 22,
        backgroundColor: main ? c.strong : c.raised,
        boxShadow: main ? undefined : c.lift,
      }}
    >
      {icon && <Icon name={icon} color={main ? c.onStrong : c.ink} />}
      <T weight={600} color={main ? "onStrong" : kind === "danger" ? "redText" : "ink"} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </Press>
  );
};

export const TextButton = ({
  label,
  onPress,
  inverse,
}: {
  label: string;
  onPress: () => void;
  inverse?: boolean;
}) => (
  <Press
    onPress={onPress}
    hitSlop={6}
    style={{ minHeight: 32, justifyContent: "center", paddingHorizontal: 8 }}
  >
    <T size={13} weight={600} color={inverse ? "onStrong" : "ink"}>
      {label}
    </T>
  </Press>
);

/** Two fields side by side, or one under the other when there is no room. */
export const Fields = ({ children }: { children: ReactNode }) => (
  <Card style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 14 }}>{children}</Card>
);

export const fieldStyle = (wide?: boolean): ViewStyle => ({
  gap: 6,
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: wide ? "100%" : 130,
});

export const FieldLabel = ({ children }: { children: string }) => (
  <T size={13} weight={500}>
    {children}
  </T>
);
export const Help = ({ children }: { children?: string }) =>
  children ? (
    <T size={12} color="muted">
      {children}
    </T>
  ) : null;

const Input = ({ before, after, ...rest }: TextInputProps & { before?: ReactNode; after?: ReactNode }) => {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 44,
        paddingHorizontal: focused ? 11 : 12,
        borderRadius: 14,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? c.ink : c.faint,
        backgroundColor: c.raised,
      }}
    >
      {before}
      <TextInput
        autoComplete="off"
        autoCorrect={false}
        returnKeyType="done"
        maxFontSizeMultiplier={1.6}
        placeholderTextColor={c.muted}
        cursorColor={c.ink}
        selectionColor={c.faint}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 40,
          padding: 0,
          fontFamily: FONT[600],
          fontSize: 16,
          color: c.ink,
          fontVariant: ["tabular-nums"],
          outlineWidth: 0,
        }}
      />
      {after}
    </View>
  );
};

const grouped = (value: number) => {
  const [whole, part] = String(value).split(".");
  return groupDigits(whole) + (part ? `.${part}` : "");
};

export const NumberField = ({
  label,
  help,
  value,
  onChange,
  unit = "₹",
  max = 999_999_999,
  wide,
}: {
  label: string;
  help?: string;
  value: number;
  onChange: (value: number) => void;
  unit?: "₹" | "%";
  max?: number;
  wide?: boolean;
}) => {
  // While typing, keep exactly what was typed; otherwise show 3,00,000 style grouping.
  const [draft, setDraft] = useState<string | null>(null);

  const type = (raw: string) => {
    const [whole, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
    const text = rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
    const next = Number(text) || 0;
    if (next > max) return;
    setDraft(text);
    onChange(next);
  };

  return (
    <View style={fieldStyle(wide)}>
      <FieldLabel>{label}</FieldLabel>
      <Input
        aria-label={label}
        accessibilityHint={help}
        inputMode="decimal"
        placeholder="0"
        selectTextOnFocus
        value={draft ?? (value ? grouped(value) : "")}
        onFocus={() => setDraft(value ? String(value) : "")}
        onBlur={() => setDraft(null)}
        onChangeText={type}
        before={
          unit === "₹" && (
            <T size={13} color="muted">
              ₹
            </T>
          )
        }
        after={
          unit === "%" && (
            <T size={13} color="muted">
              {t("% a year")}
            </T>
          )
        }
      />
      <Help>{help}</Help>
    </View>
  );
};

export const TextField = ({
  label,
  value,
  onChange,
  wide,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  wide?: boolean;
}) => (
  <View style={fieldStyle(wide)}>
    <FieldLabel>{label}</FieldLabel>
    <Input aria-label={label} autoCapitalize="words" maxLength={60} value={value} onChangeText={onChange} />
  </View>
);

export const SearchField = ({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const c = useColors();
  return (
    <Input
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChangeText={onChange}
      returnKeyType="search"
      before={<Icon name="search" color={c.muted} />}
    />
  );
};

/** One choice out of a few. The black bead slides to the chosen one. */
export function Segmented<V extends string | number>({
  label,
  help,
  options,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  options: Array<{ value: V; label: string; note?: string }>;
  value: V;
  onChange: (value: V) => void;
}) {
  const c = useColors();
  const still = useStill();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 6) / options.length;
  const at = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    Animated.timing(at, {
      toValue: index,
      duration: still ? 0 : 280,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    }).start();
  }, [at, index, still]);

  return (
    <View style={fieldStyle(true)}>
      <FieldLabel>{label}</FieldLabel>
      <View
        role="radiogroup"
        aria-label={label}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: "row", padding: 3, borderRadius: 22, backgroundColor: c.raised, boxShadow: c.lift }}
      >
        <Animated.View
          style={{
            position: "absolute",
            top: 3,
            bottom: 3,
            left: 3,
            width: step,
            borderRadius: 19,
            backgroundColor: c.strong,
            transform: [{ translateX: Animated.multiply(at, step) }],
          }}
        />
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-label={option.note ? `${option.label}, ${option.note}` : option.label}
              aria-checked={chosen}
              onPress={() => onChange(option.value)}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", padding: 2 }}
            >
              <T weight={500} color={chosen ? "onStrong" : "muted"} center>
                {option.label}
              </T>
              {option.note && (
                <T size={12} color={chosen ? "onStrong" : "muted"} center>
                  {option.note}
                </T>
              )}
            </Pressable>
          );
        })}
      </View>
      <Help>{help}</Help>
    </View>
  );
}

export const Line = ({
  label,
  note,
  value,
  strong,
}: {
  label: string;
  note?: string;
  value: ReactNode;
  strong?: boolean;
}) => {
  const c = useColors();
  return (
    <View
      style={[
        { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 6 },
        strong && { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.well },
      ]}
    >
      <View style={{ flex: 1 }}>
        <T color={strong ? "ink" : "muted"} weight={strong ? 600 : 400}>
          {label}
        </T>
        {note && (
          <T size={12} color="muted">
            {note}
          </T>
        )}
      </View>
      {typeof value === "object" ? value : <T weight={500}>{value}</T>}
    </View>
  );
};

export const Problems = ({ items }: { items: string[] }) => {
  const c = useColors();
  if (!items.length) return null;
  return (
    <Card style={{ flexDirection: "row", gap: 10, paddingVertical: 12 }}>
      <Icon name="alert" color={c.red} />
      <View style={{ flex: 1 }} role="alert">
        {items.map((item) => (
          <T key={item}>{t(item)}</T>
        ))}
      </View>
    </Card>
  );
};
