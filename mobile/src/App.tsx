import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Mask, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import { t } from "./i18n";
import LoanApp from "./LoanApp";
import { eraseLoans } from "./loanForm";
import { checkPin, hasPin, removePin } from "./lock";
import { pinProblem } from "./screens/SettingsScreen";
import { Button, Card, TextButton } from "./ui/controls";
import { PinPad } from "./ui/PinPad";
import { T } from "./ui/Text";
import { COLORS, saveTheme, savedTheme, ThemeContext, useColors, type ThemeName } from "./ui/theme";

/** Time in the background after which the PIN is asked for again. */
const LOCK_AFTER = 60_000;

export default function App() {
  const [ready, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const [theme, setTheme] = useState<ThemeName>(savedTheme);
  const [locked, setLocked] = useState(hasPin);
  const c = COLORS[theme];

  const leftAt = useRef(0);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt.current = Date.now();
      else if (state === "active") {
        if (leftAt.current && Date.now() - leftAt.current > LOCK_AFTER && hasPin()) setLocked(true);
        leftAt.current = 0;
      }
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.page).catch(() => {});
  }, [c.page]);

  // With no font the phone's own is used rather than nothing at all.
  if (!ready && !fontError) return <View style={{ flex: 1, backgroundColor: c.page }} />;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeContext.Provider value={c}>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        <View style={{ flex: 1, backgroundColor: c.page }}>
          <View style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}>
            <Dots />
            {locked ? (
              <LockScreen onOpen={() => setLocked(false)} />
            ) : (
              <LoanApp
                theme={theme}
                onTheme={(next) => {
                  saveTheme(next);
                  setTheme(next);
                }}
              />
            )}
          </View>
        </View>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

/** A faint field of dots behind the main number, fading out downwards. */
const Dots = () => {
  const c = useColors();
  return (
    <Svg style={{ position: "absolute", top: 0, left: 0, right: 0 }} width="100%" height={320} pointerEvents="none" aria-hidden>
      <Defs>
        <Pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">
          <Circle cx="4" cy="4" r="1.1" fill={c.dot} />
        </Pattern>
        <RadialGradient id="away" cx="85%" cy="10%" r="85%">
          <Stop offset="0" stopColor="#fff" stopOpacity="1" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </RadialGradient>
        <Mask id="soft">
          <Rect width="100%" height="100%" fill="url(#away)" />
        </Mask>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#dots)" mask="url(#soft)" />
    </Svg>
  );
};

const LockScreen = ({ onOpen }: { onOpen: () => void }) => {
  const [forgot, setForgot] = useState(false);
  return (
    <View style={{ flex: 1, justifyContent: "center", gap: 16, padding: 16 }}>
      {forgot ? (
        <>
          <Card style={{ gap: 4, paddingVertical: 24 }}>
            <T size={18} weight={600} center role="heading">
              {t("Forgot the PIN?")}
            </T>
            <T color="muted" center>
              {t("The PIN cannot be recovered. You can only erase every loan on this phone and start again")}
            </T>
          </Card>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button kind="main" label={t("Try the PIN again")} onPress={() => setForgot(false)} />
            <Button
              kind="danger"
              label={t("Erase all loans")}
              onPress={async () => {
                // Loans go first, so a failure can never leave them open without a PIN.
                eraseLoans();
                await removePin();
                onOpen();
              }}
            />
          </View>
        </>
      ) : (
        <>
          <PinPad
            title={t("Enter your PIN")}
            onPin={async (pin) => {
              const result = await checkPin(pin);
              if (!result.ok) return pinProblem(result.waitSeconds);
              onOpen();
            }}
          />
          <View style={{ alignItems: "center" }}>
            <TextButton label={t("Forgot the PIN?")} onPress={() => setForgot(true)} />
          </View>
        </>
      )}
    </View>
  );
};
