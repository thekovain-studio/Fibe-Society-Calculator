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
import { eraseTyped } from "./calc/kit";
import { askFinger, canUseFinger, fingerOn, turnFingerOff } from "./finger";
import { t } from "./i18n";
import LoanApp from "./LoanApp";
import { eraseLoans } from "./loanForm";
import { checkPin, mustUnlock, noteOpened, removePin } from "./lock";
import { forgetServer, forgetSession, hadSession, readServer } from "./server/session";
import { eraseFromServer } from "./server/useServer";
import { clearShared } from "./share";
import { pinProblem } from "./screens/SettingsScreen";
import { Button, Card, TextButton } from "./ui/controls";
import { Dots, wakeDots } from "./ui/Dots";
import { Opening } from "./ui/Opening";
import { PinPad } from "./ui/PinPad";
import { T } from "./ui/Text";
import { COLORS, saveTheme, savedTheme, ThemeContext, type ThemeName } from "./ui/theme";

const lockMinutes = () => readServer()?.lockMinutes;

export default function App() {
  const [ready, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const [theme, setTheme] = useState<ThemeName>(savedTheme);
  const [locked, setLocked] = useState(() => mustUnlock(lockMinutes()));
  const [opening, setOpening] = useState(true);
  const c = COLORS[theme];

  useEffect(clearShared, []);

  const leftAt = useRef(0);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt.current = Date.now();
      else if (state === "active") {
        if (leftAt.current && mustUnlock(lockMinutes(), Date.now() - leftAt.current)) setLocked(true);
        leftAt.current = 0;
      }
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.page).catch(() => {});
  }, [c.page]);

  // With no font the phone's own is used rather than nothing at all.
  const drawn = ready || !!fontError;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeContext.Provider value={c}>
        <StatusBar style={theme === "dark" && !opening ? "light" : "dark"} />
        <View onTouchStart={wakeDots} style={{ flex: 1, backgroundColor: c.page }}>
          <View style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}>
            <Dots />
            {!drawn ? null : locked ? (
              <LockScreen
                ask={!opening}
                onOpen={() => {
                  noteOpened();
                  setLocked(false);
                }}
              />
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
          {opening && <Opening ready={drawn} onDone={() => setOpening(false)} />}
        </View>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

/** `ask`: the fingerprint is asked for by itself, once the opening is over. */
const LockScreen = ({ ask, onOpen }: { ask: boolean; onOpen: () => void }) => {
  const [forgot, setForgot] = useState(false);
  const [finger, setFinger] = useState(fingerOn);
  const [changed, setChanged] = useState(false);

  const touch = async () => {
    const result = canUseFinger() ? await askFinger(t("Open the app with your fingerprint")) : "changed";
    if (result === "yes") return onOpen();
    if (result === "no") return;
    // Someone else's finger may have been added. Only the password can say who this is.
    await turnFingerOff();
    if (hadSession()) {
      await forgetSession();
      eraseFromServer();
    }
    setFinger(false);
    setChanged(true);
  };
  useEffect(() => {
    if (finger && ask) touch();
    // Once, when the lock appears. After that the button asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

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
                eraseTyped();
                await forgetServer();
                await turnFingerOff();
                clearShared();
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
          {changed && (
            <T center color="muted" role="status">
              {t("The fingerprints on this phone have changed. Enter your PIN. If you were signed in to the server, sign in again")}
            </T>
          )}
          {finger && (
            <View style={{ flexDirection: "row" }}>
              <Button icon="finger" label={t("Use fingerprint")} onPress={touch} />
            </View>
          )}
          <View style={{ alignItems: "center" }}>
            <TextButton label={t("Forgot the PIN?")} onPress={() => setForgot(true)} />
          </View>
        </>
      )}
    </View>
  );
};
