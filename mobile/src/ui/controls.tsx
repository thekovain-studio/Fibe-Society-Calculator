import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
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
import { feel, type Feel } from "./feel";
import { Icon, type IconName } from "./Icon";
import { NATIVE, useBead } from "./motion";
import { FONT, T } from "./Text";
import { useColors } from "./theme";

/** The one way to react to a touch, so that every press can be felt. */
const felt =
  (kind: Feel, onPress: PressableProps["onPress"]): PressableProps["onPress"] =>
  (e) => {
    feel(kind);
    onPress?.(e);
  };
export const Touch = ({ kind = "tap", onPress, ...rest }: PressableProps & { kind?: Feel }) => (
  <Pressable {...rest} onPress={felt(kind, onPress)} />
);
const SoftPressable = Animated.createAnimatedComponent(Pressable);

/** Anything that can be pressed gives a little under the finger. */
export const Press = ({
  style,
  kind = "tap",
  onPress,
  ...rest
}: Omit<PressableProps, "style" | "onPressIn" | "onPressOut"> & { style?: StyleProp<ViewStyle>; kind?: Feel }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const give = (toValue: number, speed: number) =>
    Animated.spring(scale, { toValue, speed, bounciness: 0, useNativeDriver: NATIVE }).start();
  return (
    <SoftPressable
      role="button"
      {...rest}
      onPress={felt(kind, onPress)}
      onPressIn={() => give(0.95, 60)}
      onPressOut={() => give(1, 18)}
      style={[style, { transform: [{ scale }] }]}
    />
  );
};

/** Light frosted glass: the dots behind show through faintly, and the edge catches the light. */
export const Card = ({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) => {
  const c = useColors();
  return (
    <View
      style={[
        { padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.rim, backgroundColor: c.glass, boxShadow: c.sheen },
        style,
      ]}
    >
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
        returnKeyType={rest.multiline ? undefined : "done"}
        maxFontSizeMultiplier={1.6}
        placeholderTextColor={c.muted}
        cursorColor={c.ink}
        selectionColor={c.faint}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          feel("tick");
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: rest.multiline ? 120 : 40,
          paddingHorizontal: 0,
          paddingVertical: rest.multiline ? 10 : 0,
          textAlignVertical: rest.multiline ? "top" : "center",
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
  after = unit === "%" ? t("% a year") : undefined,
  whole,
  max = 999_999_999,
  wide,
}: {
  label: string;
  help?: string;
  value: number;
  onChange: (value: number) => void;
  unit?: "₹" | "%";
  /** What the number counts, shown behind it. It is then not in rupees. */
  after?: string;
  /** No decimals. */
  whole?: boolean;
  max?: number;
  wide?: boolean;
}) => {
  // While typing, keep exactly what was typed; otherwise show 3,00,000 style grouping.
  const [draft, setDraft] = useState<string | null>(null);

  const type = (raw: string) => {
    const [front, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
    const text = rest.length && !whole ? `${front}.${rest.join("").slice(0, 2)}` : front;
    const next = Number(text) || 0;
    if (next > max) return feel("wrong");
    setDraft(text);
    onChange(next);
  };

  return (
    <View style={fieldStyle(wide)}>
      <FieldLabel>{label}</FieldLabel>
      <Input
        aria-label={label}
        accessibilityHint={help}
        inputMode={whole ? "numeric" : "decimal"}
        placeholder="0"
        selectTextOnFocus
        value={draft ?? (value ? grouped(value) : "")}
        onFocus={() => setDraft(value ? String(value) : "")}
        onBlur={() => setDraft(null)}
        onChangeText={type}
        before={
          after === undefined && (
            <T size={13} color="muted">
              ₹
            </T>
          )
        }
        after={
          !!after && (
            <T size={13} color="muted">
              {after}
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
  help,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  wide?: boolean;
  help?: string;
} & Pick<
  TextInputProps,
  "autoCapitalize" | "autoComplete" | "autoFocus" | "inputMode" | "maxLength" | "multiline" | "onSubmitEditing" | "placeholder" | "secureTextEntry"
> & { after?: ReactNode }) => (
  <View style={fieldStyle(wide)}>
    <FieldLabel>{label}</FieldLabel>
    <Input aria-label={label} accessibilityHint={help} autoCapitalize="words" maxLength={60} {...rest} value={value} onChangeText={onChange} />
    <Help>{help}</Help>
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
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 6) / options.length;
  const { at } = useBead(index);
  const slide = useMemo(() => Animated.multiply(at, step), [at, step]);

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
            transform: [{ translateX: slide }],
          }}
        />
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <Touch
              kind="tick"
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
            </Touch>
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
          <T key={item}>{item}</T>
        ))}
      </View>
    </Card>
  );
};
