import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { getLang, longDate, setLang, t, type Lang } from "./i18n";
import type { SavedLoan } from "./loanForm";
import { ChartsScreen } from "./screens/ChartsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { LoanScreen } from "./screens/LoanScreen";
import { MonthsScreen } from "./screens/MonthsScreen";
import { SavedScreen } from "./screens/SavedScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { StatementScreen } from "./screens/StatementScreen";
import { shareStatement } from "./share";
import { statementFileName, statementSections, statementText } from "./statement";
import { statementHtml } from "./statementHtml";
import { Press, Round, TextButton, useStill } from "./ui/controls";
import { Icon, type IconName } from "./ui/Icon";
import { Money, T } from "./ui/Text";
import { useColors, type ThemeName } from "./ui/theme";
import { useLoan } from "./useLoan";

type Tab = "home" | "loan" | "months" | "charts" | "statement";
export type Screen = Tab | "saved" | "settings";

/** What the screens can ask the app to do. */
export interface Actions {
  go: (screen: Screen) => void;
  copy: () => void;
  copied: boolean;
  share: () => void;
  sharing: boolean;
  save: () => void;
  startNew: () => void;
  open: (loan: SavedLoan) => void;
  remove: (loan: SavedLoan) => void;
}

const TABS: Array<{ id: Tab; label: string; icon: IconName }> = [
  { id: "home", label: "Home", icon: "home" },
  { id: "loan", label: "Loan", icon: "loan" },
  { id: "months", label: "Unpaid", icon: "months" },
  { id: "charts", label: "Charts", icon: "charts" },
  { id: "statement", label: "Statement", icon: "statement" },
];

const TITLES: Record<Screen, string> = {
  home: "Loan closure",
  loan: "Loan details",
  months: "Unpaid months",
  charts: "Charts and working",
  statement: "Statement",
  saved: "Saved loans",
  settings: "Settings",
};

const isTab = (screen: Screen): screen is Tab => TABS.some((x) => x.id === screen);

/** Tabs go back to Home; Saved and Settings go back to the tab they were opened from. */
function useScreen() {
  const [screen, setScreen] = useState<Screen>("home");
  const tab = useRef<Tab>("home");
  const go = useCallback((next: Screen) => {
    if (isTab(next)) tab.current = next;
    setScreen(next);
  }, []);
  const back = useCallback(() => go(isTab(screen) ? "home" : tab.current), [go, screen]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen === "home") return false;
      back();
      return true;
    });
    return () => listener.remove();
  }, [screen, back]);

  return { screen, go, back };
}

/** True while the keyboard covers part of the screen. */
const useKeyboard = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const listeners = [
      Keyboard.addListener("keyboardDidShow", () => setOpen(true)),
      Keyboard.addListener("keyboardDidHide", () => setOpen(false)),
    ];
    return () => listeners.forEach((x) => x.remove());
  }, []);
  return open;
};

export default function LoanApp({
  theme,
  onTheme,
}: {
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const loan = useLoan();
  const { screen, go, back } = useScreen();
  const typing = useKeyboard();
  const [lang, setLangState] = useState<Lang>(getLang);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [dock, setDock] = useState(0);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 6000 : 2500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const cannotStore = () => setToast({ text: t("Could not save. The phone's storage may be full") });

  const actions: Actions = {
    go,
    copied,
    sharing,
    copy: async () => {
      if (!loan.ready) return;
      try {
        await Clipboard.setStringAsync(statementText(loan.form, loan));
        setCopied(true);
      } catch {
        setToast({ text: t("Could not copy. Try again") });
      }
    },
    share: async () => {
      if (!loan.ready || sharing) return;
      setSharing(true);
      const title = t("Loan closure statement");
      try {
        const html = statementHtml(
          title,
          statementSections(loan.form, loan),
          t("For estimates only. Not connected to the society ledger")
        );
        await shareStatement(html, statementFileName(loan.form), title);
      } catch {
        setToast({ text: t("Could not make the PDF. Try again") });
      }
      setSharing(false);
    },
    save: () => {
      if (loan.save()) setToast({ text: t("Loan saved") });
      else cannotStore();
    },
    startNew: () => {
      const before = loan.doc;
      loan.reset();
      if (!loan.untouched) setToast({ text: t("New loan started"), undo: () => loan.restore(before) });
    },
    open: (saved) => {
      const before = loan.doc;
      const mayLose = !loan.untouched && !loan.inList;
      loan.open(saved);
      if (mayLose) setToast({ text: t("Loan opened"), undo: () => loan.restore(before) });
      go("home");
    },
    remove: (saved) => {
      const before = loan.saved;
      if (loan.remove(saved.id)) setToast({ text: t("Loan deleted"), undo: () => loan.putBack(before) });
      else cannotStore();
    },
  };

  const named = [loan.form.memberName, loan.form.loanNo].filter(Boolean).join(", ");
  const subtitle = screen === "home" ? named || (loan.ready ? longDate(loan.form.asOfDate) : "") : "";

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <ScrollView
          // A new screen starts at the top.
          key={screen}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: 12,
            paddingTop: insets.top + 12,
            paddingHorizontal: 16,
            paddingBottom: dock + 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingLeft: isTab(screen) ? 4 : 0 }}>
            {!isTab(screen) && <Round icon="back" label={t("Back")} onPress={back} />}
            <View style={{ flex: 1, paddingLeft: isTab(screen) ? 0 : 4 }}>
              <T testID="title" role="heading" size={20} weight={600}>
                {t(TITLES[screen])}
              </T>
              {!!subtitle && (
                <T testID="subtitle" size={13} color="muted" numberOfLines={1}>
                  {subtitle}
                </T>
              )}
            </View>
            {isTab(screen) && (
              <>
                <Round icon="saved" label={t("Saved loans")} onPress={() => go("saved")} />
                <Round icon="settings" label={t("Settings")} onPress={() => go("settings")} />
              </>
            )}
          </View>

          {screen === "home" && <HomeScreen loan={loan} actions={actions} />}
          {screen === "loan" && <LoanScreen loan={loan} />}
          {screen === "months" && <MonthsScreen loan={loan} />}
          {screen === "charts" && <ChartsScreen loan={loan} actions={actions} />}
          {screen === "statement" && <StatementScreen loan={loan} actions={actions} />}
          {screen === "saved" && <SavedScreen loan={loan} actions={actions} />}
          {screen === "settings" && (
            <SettingsScreen
              loan={loan}
              theme={theme}
              onTheme={onTheme}
              lang={lang}
              onLang={(next) => {
                setLang(next);
                setLangState(next);
              }}
              onNew={actions.startNew}
            />
          )}
        </ScrollView>

        <View
          pointerEvents="box-none"
          onLayout={(e) => setDock(e.nativeEvent.layout.height)}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            gap: 8,
            paddingTop: 20,
            paddingHorizontal: 16,
            paddingBottom: typing ? 8 : insets.bottom + 12,
          }}
        >
          <Fade />
          {toast && (
            <View
              role="status"
              aria-live="polite"
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                minHeight: 44,
                paddingLeft: 20,
                paddingRight: 8,
                paddingVertical: 4,
                borderRadius: 22,
                backgroundColor: c.strong,
              }}
            >
              <T color="onStrong" style={{ flex: 1 }}>
                {toast.text}
              </T>
              {toast.undo && (
                <TextButton
                  inverse
                  label={t("Undo")}
                  onPress={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                />
              )}
            </View>
          )}

          {(screen === "loan" || screen === "months") && (
            <Press
              testID="live"
              onPress={() => go("home")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                minHeight: 44,
                paddingHorizontal: 20,
                borderRadius: 22,
                backgroundColor: c.raised,
                boxShadow: c.liftHigh,
              }}
            >
              <T color="muted">{t("Amount to close")}</T>
              {loan.ready ? (
                <Money value={loan.calc.finalClosureAmount} size={17} weight={600} />
              ) : (
                <T color="muted">{t(loan.problems.length ? "Correct the loan" : "Not ready yet")}</T>
              )}
            </Press>
          )}

          {isTab(screen) && !typing && <Nav screen={screen} go={go} />}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Lets the page fade out behind the floating controls. */
const Fade = () => {
  const c = useColors();
  return (
    <Svg style={{ position: "absolute", inset: 0 }} width="100%" height="100%" pointerEvents="none" aria-hidden>
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.page} stopOpacity="0" />
          <Stop offset="0.6" stopColor={c.page} stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#fade)" />
    </Svg>
  );
};

const Nav = ({ screen, go }: { screen: Tab; go: (screen: Screen) => void }) => {
  const c = useColors();
  const still = useStill();
  const index = TABS.findIndex((x) => x.id === screen);
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 8) / TABS.length;
  const at = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.timing(at, { toValue: index, duration: still ? 0 : 280, useNativeDriver: false }).start();
  }, [at, index, still]);

  return (
    <View
      role="navigation"
      aria-label={t("Main")}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: "row", padding: 4, borderRadius: 28, backgroundColor: c.raised, boxShadow: c.liftHigh }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 4,
          bottom: 4,
          left: 4,
          width: step,
          borderRadius: 24,
          backgroundColor: c.strong,
          transform: [{ translateX: Animated.multiply(at, step) }],
        }}
      />
      {TABS.map((x) => {
        const chosen = x.id === screen;
        return (
          <Pressable
            key={x.id}
            role="tab"
            aria-label={t(x.label)}
            aria-selected={chosen}
            onPress={() => go(x.id)}
            style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name={x.icon} color={chosen ? c.onStrong : c.muted} />
            <T size={11} weight={500} color={chosen ? "onStrong" : "muted"} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {t(x.label)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};
