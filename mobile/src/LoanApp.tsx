import * as Clipboard from "expo-clipboard";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Animated, BackHandler, Keyboard, KeyboardAvoidingView, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { APP_NAME } from "./about";
import { calcOf } from "./calc";
import type { CalcId } from "./calc/kit";
import { reportFileName, reportSections, reportText } from "./calc/report";
import { readRulesFrom, usualRules } from "./calc/rules";
import { useCalcs } from "./calc/useCalcs";
import { compare } from "./closing";
import { getLang, longDate, setLang, t, type Lang } from "./i18n";
import { backupFileName, backupText, readBackup, type SavedLoan } from "./loanForm";
import { CalcScreen, CalcsScreen, RatesScreen } from "./screens/CalcScreens";
import { CalendarScreen } from "./screens/CalendarScreen";
import { ChartsScreen } from "./screens/ChartsScreen";
import { ClosureScreen } from "./screens/ClosureScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { LoanScreen } from "./screens/LoanScreen";
import { EligibilityScreen, LedgerScreen, SaakhScreen } from "./screens/MemberPages";
import { MemberScreen } from "./screens/MemberScreen";
import { MonthsScreen } from "./screens/MonthsScreen";
import { MoreScreen } from "./screens/MoreScreen";
import { PrivacyScreen } from "./screens/PrivacyScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { ReportScreen } from "./screens/ReportScreen";
import { SavedScreen } from "./screens/SavedScreen";
import { ServerScreen } from "./screens/ServerScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { FiguresScreen, InsuranceScreen, NoticesScreen, RetiringScreen } from "./screens/SocietyPages";
import { StatementScreen } from "./screens/StatementScreen";
import { fillLoan, type Member, type MemberLoan, type MemberName } from "./server/data";
import { useServer } from "./server/useServer";
import { pickBackup, shareBackup, shareStatement } from "./share";
import { statementFileName, statementSections, statementText, type StatementSection } from "./statement";
import { statementHtml } from "./statementHtml";
import { differenceText } from "./ui/Changes";
import { Press, Round, TextButton, Touch } from "./ui/controls";
import { feel } from "./ui/feel";
import { Initials } from "./ui/Initials";
import { Flow } from "./ui/Flow";
import { Icon, type IconName } from "./ui/Icon";
import { Appear, Fresh, useBead } from "./ui/motion";
import { NewsScreen, NewsSheet } from "./ui/News";
import { Money, T } from "./ui/Text";
import { Spot, Tour } from "./ui/Tour";
import { useColors, type ThemeName } from "./ui/theme";
import { rememberNews, unreadNews } from "./news";
import { tourSeen } from "./tour";
import { useLoan } from "./useLoan";

type Tab = "home" | "member" | "closure" | "calcs" | "more";
/** The loan's own pages, chosen in the strip above them. */
type Part = "closure" | "loan" | "months" | "charts" | "statement";
export type Screen =
  | Tab
  | Part
  | "saved" | "settings" | "privacy" | "rates" | "server" | "profile" | "calendar" | "report" | "news"
  | "canBorrow" | "score" | "ledger" | "notices" | "retiring" | "cover" | "figures"
  | CalcId;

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
  backup: () => void;
  restore: () => void;
  copyCalc: () => void;
  shareCalc: () => void;
  clearCalc: () => void;
}

const TABS: Array<{ id: Tab; label: string; icon: IconName }> = [
  { id: "home", label: "Home", icon: "home" },
  { id: "member", label: "Members", icon: "search" },
  { id: "closure", label: "Loan", icon: "loan" },
  { id: "calcs", label: "Calculate", icon: "grid" },
  { id: "more", label: "More", icon: "more" },
];
const PARTS: Array<{ id: Part; label: string }> = [
  { id: "closure", label: "Answer" },
  { id: "loan", label: "Details" },
  { id: "months", label: "Unpaid" },
  { id: "charts", label: "Charts" },
  { id: "statement", label: "Statement" },
];

const TITLES: Record<Exclude<Screen, CalcId>, string> = {
  home: APP_NAME,
  more: "More",
  closure: "Loan closure",
  loan: "Loan details",
  months: "Unpaid months",
  charts: "Charts and working",
  statement: "Statement",
  saved: "Saved loans",
  settings: "Settings",
  privacy: "Privacy policy",
  calcs: "All calculators",
  rates: "Society rates",
  server: "Society server",
  member: "Find a member",
  profile: "My profile",
  calendar: "Society calendar",
  report: "Report a problem",
  news: "What's new",
  canBorrow: "Loan eligibility",
  score: "Saakh score",
  ledger: "Member statement",
  notices: "Notices and alerts",
  retiring: "Retiring members",
  cover: "Group insurance",
  figures: "Society figures",
};

const titleOf = (screen: Screen) => calcOf(screen)?.title ?? TITLES[screen as keyof typeof TITLES];
const isTab = (screen: Screen): screen is Tab => TABS.some((x) => x.id === screen);
const isPart = (screen: Screen): screen is Part => PARTS.some((x) => x.id === screen);
/** The screens with the bar below. */
const isMain = (screen: Screen) => isTab(screen) || isPart(screen);

/** Tabs go back to Home, a loan's pages to its answer, and every other screen to the one it was opened from. */
function useScreen(closeTour: RefObject<(() => void) | null>) {
  // The way here, starting at a tab.
  const [trail, setTrail] = useState<Screen[]>(["home"]);
  const screen = trail[trail.length - 1];
  const go = useCallback((next: Screen) => {
    Keyboard.dismiss();
    // Lets the touch show first; the new screen may take a moment to draw.
    startTransition(() =>
      setTrail((way) => (isTab(next) ? [next] : isPart(next) ? ["closure", next] : way.includes(next) ? way.slice(0, way.indexOf(next) + 1) : [...way, next]))
    );
  }, []);
  const back = useCallback(() => go(trail[trail.length - 2] ?? "home"), [go, trail]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (closeTour.current) {
        closeTour.current();
        return true;
      }
      if (screen === "home") return false;
      back();
      return true;
    });
    return () => listener.remove();
  }, [screen, back, closeTour]);

  // Where the screen sits, from left to right.
  const order = isPart(screen)
    ? TABS.findIndex((x) => x.id === "closure") + PARTS.findIndex((x) => x.id === screen) / 10
    : isTab(screen)
      ? TABS.findIndex((x) => x.id === screen)
      : TABS.length + trail.length;
  return { screen, order, go, back };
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
  const closeTour = useRef<(() => void) | null>(null);
  const { screen, order, go, back } = useScreen(closeTour);
  const calcs = useCalcs(screen);
  const { calc, worked } = calcs;
  const server = useServer({
    setRules: calcs.setRules,
    onEnd: () => {
      setChosen(null);
      loan.dropServerLoans();
      calcs.dropLent();
    },
  });
  // The member that the member pages are about. Forgotten when the app closes or the sign-in ends.
  const [chosen, setChosen] = useState<MemberName | null>(null);
  const picked = { member: server.signedIn ? chosen : null, pick: setChosen };
  const openMember = (member: MemberName) => {
    setChosen(member);
    go("member");
  };
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const answerAt = useRef(0);
  const scrolled = useRef(0);
  // Offered once, and only to someone who has nothing in the app yet.
  const [touring, setTouring] = useState(() => loan.untouched && !loan.saved.length && !tourSeen());
  const [news, setNews] = useState(unreadNews);
  useEffect(() => {
    // A new user has nothing to catch up on.
    if (!news.length) rememberNews();
  }, [news]);
  const covered = touring || news.length > 0;
  const typing = useKeyboard();
  const [lang, setLangState] = useState<Lang>(getLang);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [dock, setDock] = useState(0);

  // An empty loan on screen follows the society's rate.
  const rateRules = `${calcs.rules.loans.RLN.rate} ${calcs.rules.rounding}`;
  const { untouched, reset } = loan;
  useEffect(() => {
    if (untouched) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rateRules]);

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

  const fail = (text: string) => {
    feel("wrong");
    setToast({ text });
  };
  const cannotStore = () => fail(t("Could not save. The phone's storage may be full"));

  const copyText = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopied(true);
      feel("done");
    } catch {
      fail(t("Could not copy. Try again"));
    }
  };
  const sharePdf = async (title: string, sections: StatementSection[], name: string) => {
    if (sharing) return;
    setSharing(true);
    try {
      const html = statementHtml(title, sections, t("For estimates only. The society's own records decide"));
      await shareStatement(html, name, title);
    } catch {
      fail(t("Could not make the PDF. Try again"));
    }
    setSharing(false);
  };

  const actions: Actions = {
    go,
    copied,
    sharing,
    copy: () => {
      if (loan.ready) copyText(statementText(loan.form, loan));
    },
    share: () => {
      if (loan.ready)
        sharePdf(t("Loan closure statement"), statementSections(loan.form, loan), statementFileName(loan.form));
    },
    copyCalc: () => {
      if (calc && worked?.result) copyText(reportText(calc, worked));
    },
    shareCalc: () => {
      if (calc && worked?.result) sharePdf(t(calc.title), reportSections(calc, worked), reportFileName(calc));
    },
    clearCalc: () => {
      if (calc) setToast({ text: t("Calculator cleared"), undo: calcs.clear(calc.id) });
    },
    save: () => {
      if (!loan.save()) return cannotStore();
      feel("done");
      setToast({ text: t("Loan saved") });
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
      go("closure");
    },
    remove: (saved) => {
      const before = loan.saved;
      if (loan.remove(saved.id)) setToast({ text: t("Loan deleted"), undo: () => loan.putBack(before) });
      else cannotStore();
    },
    backup: async () => {
      if (sharing) return;
      setSharing(true);
      try {
        await shareBackup(backupText(loan.saved), backupFileName(), t("Backup of saved loans"));
      } catch {
        fail(t("Could not make the backup. Try again"));
      }
      setSharing(false);
    },
    restore: async () => {
      if (sharing) return;
      setSharing(true);
      try {
        const text = await pickBackup();
        const loans = text === null ? null : readBackup(text);
        if (loans) {
          const before = loan.saved;
          const added = loan.addAll(loans);
          if (added === null) cannotStore();
          else if (added === 0) setToast({ text: t("Every loan in this file is already here") });
          else {
            feel("done");
            setToast({ text: t("Loans added: {n}", { n: added }), undo: () => loan.putBack(before) });
          }
        } else if (text !== null) fail(t("This file is not a backup from this app, or it is damaged"));
      } catch {
        fail(t("Could not open the file. Try again"));
      }
      setSharing(false);
    },
  };

  const fill = (member: Member, chosen: MemberLoan) => {
    const before = loan.doc;
    // What came from the server can be opened again; only typed work needs a way back.
    const mayLose = !loan.untouched && !loan.inList && !loan.form.fromServer;
    loan.fill((blank) => fillLoan(blank, member, chosen));
    feel("done");
    setToast({ text: t("Filled from the server"), undo: mayLose ? () => loan.restore(before) : undefined });
  };

  const chooseLang = (next: Lang) => {
    setLang(next);
    setLangState(next);
  };

  const named = [loan.form.memberName, loan.form.loanNo].filter(Boolean).join(", ");
  const subtitle = isPart(screen) ? named || (screen === "closure" && loan.ready ? longDate(loan.form.asOfDate) : "") : "";
  const me = screen === "home" && server.signedIn ? server.session!.name : "";
  const live = screen === "loan" || screen === "months";
  const change = useMemo(() => (live ? compare(loan.form) : null), [live, loan.form]);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View aria-hidden={covered} style={{ flex: 1 }}>
        <Flow id={screen} order={order}>
        <ScrollView
          ref={(view) => {
            // The screen that slides away must not take this with it.
            if (view && view !== page.current) {
              page.current = view;
              scrolled.current = 0;
            }
          }}
          onScroll={(e) => (scrolled.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: 12,
            paddingTop: insets.top + 12,
            paddingHorizontal: 16,
            paddingBottom: dock + 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingLeft: isMain(screen) ? 4 : 0 }}>
            {!isMain(screen) && <Round icon="back" label={t("Back")} onPress={back} />}
            {!!me && (
              <Press aria-label={`${t("My profile")}, ${me}`} onPress={() => go("profile")} style={{ borderRadius: 22 }}>
                <Initials name={me} />
              </Press>
            )}
            <View style={{ flex: 1, paddingLeft: isMain(screen) ? 0 : 4 }}>
              {!!me && (
                <T testID="hello" size={17} weight={600} numberOfLines={1}>
                  {me}
                </T>
              )}
              <T testID="title" role="heading" size={me ? 13 : 20} weight={me ? 400 : 600} color={me ? "muted" : "ink"} numberOfLines={me ? 1 : undefined}>
                {me ? server.server!.name : t(titleOf(screen))}
              </T>
              {!!subtitle && (
                <T testID="subtitle" size={13} color="muted" numberOfLines={1}>
                  {subtitle}
                </T>
              )}
            </View>
            {calc && <Round icon="settings" label={t("Society rates")} onPress={() => go("rates")} />}
            {isMain(screen) && (
              <>
                {screen === "home" && server.signedIn && <Round icon="bell" label={t("Notices and alerts")} onPress={() => go("notices")} />}
                {!me && (
                  <Spot id="top-saved">
                  <Round icon="saved" label={t("Saved loans")} onPress={() => go("saved")} />
                </Spot>
                )}
                <Spot id="top-settings">
                  <Round icon="settings" label={t("Settings")} onPress={() => go("settings")} />
                </Spot>
              </>
            )}
          </View>

          {isPart(screen) && <Strip screen={screen} go={go} />}

          {screen === "home" && <HomeScreen loan={loan} actions={actions} server={server} />}
          {screen === "more" && <MoreScreen server={server} go={go} />}
          {screen === "closure" && <ClosureScreen loan={loan} actions={actions} />}
          {screen === "loan" && <LoanScreen loan={loan} server={server} onFill={fill} onSignIn={() => go("server")} />}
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
              onLang={chooseLang}
              onTour={() => setTouring(true)}
              onNew={actions.startNew}
              onPrivacy={() => go("privacy")}
              server={server}
              go={go}
            />
          )}
          {screen === "server" && (
            <ServerScreen
              server={server}
              go={go}
              fromServer={loan.saved.filter((x) => x.form.fromServer).length + (loan.form.fromServer && !loan.fromList ? 1 : 0)}
            />
          )}
          {screen === "member" && (
            <MemberScreen
              server={server}
              picked={picked}
              go={go}
              onSignIn={() => go("server")}
              onFill={(member, chosen) => {
                fill(member, chosen);
                go("closure");
              }}
            />
          )}
          {screen === "canBorrow" && <EligibilityScreen server={server} picked={picked} onSignIn={() => go("server")} />}
          {screen === "score" && <SaakhScreen server={server} picked={picked} onSignIn={() => go("server")} />}
          {screen === "ledger" && <LedgerScreen server={server} picked={picked} onSignIn={() => go("server")} />}
          {screen === "notices" && <NoticesScreen server={server} go={go} onMember={openMember} />}
          {screen === "retiring" && <RetiringScreen server={server} go={go} onMember={openMember} />}
          {screen === "cover" && <InsuranceScreen server={server} go={go} onMember={openMember} />}
          {screen === "figures" && <FiguresScreen server={server} go={go} onMember={openMember} />}
          {screen === "profile" && <ProfileScreen server={server} go={go} />}
          {screen === "calendar" && <CalendarScreen server={server} onSignIn={() => go("server")} />}
          {screen === "report" && <ReportScreen server={server} onSignIn={() => go("server")} />}
          {screen === "privacy" && <PrivacyScreen />}
          {screen === "news" && <NewsScreen />}
          {screen === "calcs" && <CalcsScreen go={go} />}
          {screen === "rates" && (
            <RatesScreen
              calcs={calcs}
              from={readRulesFrom()}
              onUpdate={server.signedIn ? server.getRates : undefined}
              problem={server.ratesProblem}
              onReset={() => {
                const before = calcs.rules;
                calcs.setRules(usualRules);
                setToast({ text: t("Usual rates are back"), undo: () => calcs.setRules(() => before) });
              }}
            />
          )}
          {calc && (
            <CalcScreen key={calc.id} calcs={calcs} loan={loan} actions={actions} onAnswerAt={(y) => (answerAt.current = y)} />
          )}
        </ScrollView>
        </Flow>
        {insets.top > 0 && <Fade top={insets.top + 8} />}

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
          <Appear show={!!toast}>
            {toast && <View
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
            </View>}
          </Appear>

          <Appear show={live}>
            <Spot id="live">
            <LiveBar testID="live" label={t("Amount to close")} note={change ? differenceText(change) : ""} onPress={() => go("closure")}>
              {loan.ready ? (
                <Fresh value={loan.calc.finalClosureAmount}>
                  <Money value={loan.calc.finalClosureAmount} size={17} weight={600} />
                </Fresh>
              ) : (
                <T color="muted">{t(loan.problems.length ? "Correct the loan" : "Not ready yet")}</T>
              )}
            </LiveBar>
            </Spot>
          </Appear>

          <Appear show={!!calc}>
            {calc && (
              <LiveBar
                testID="calc-live"
                label={worked?.result?.label ?? t(calc.title)}
                onPress={() => {
                  Keyboard.dismiss();
                  page.current?.scrollTo({ y: answerAt.current - insets.top - 12, animated: true });
                }}
              >
                {!worked?.result ? (
                  <T color="muted">{t(worked?.problem ? "Check the figures" : "Not ready yet")}</T>
                ) : typeof worked.result.value === "number" ? (
                  <Fresh value={worked.result.value}>
                    <Money value={worked.result.value} size={17} weight={600} />
                  </Fresh>
                ) : (
                  <T size={17} weight={600}>
                    {worked.result.value}
                  </T>
                )}
              </LiveBar>
            )}
          </Appear>

          {!typing && (
            <Appear show={isMain(screen)}>{isMain(screen) && <Nav screen={isPart(screen) ? "closure" : (screen as Tab)} go={go} />}</Appear>
          )}
        </View>
      </View>
      {!touring && news.length > 0 && <NewsSheet releases={news} close={closeTour} onEnd={() => setNews([])} />}
      {touring && (
        <Tour
          screen={screen}
          go={go}
          show={loan.showExample}
          page={page}
          scrolled={scrolled}
          lang={lang}
          onLang={chooseLang}
          close={closeTour}
          onEnd={() => setTouring(false)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

/** The answer while the figures are being entered. */
const LiveBar = ({
  testID,
  label,
  note,
  onPress,
  children,
}: {
  testID: string;
  label: string;
  note?: string;
  onPress: () => void;
  children: ReactNode;
}) => {
  const c = useColors();
  return (
    <Press
      testID={testID}
      onPress={onPress}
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
      <View style={{ flexShrink: 1, paddingVertical: 4 }}>
        <T color="muted">{label}</T>
        {!!note && (
          <T size={12} weight={600}>
            {note}
          </T>
        )}
      </View>
      {children}
    </Press>
  );
};

/** Goes between the pages of one loan. */
const Strip = ({ screen, go }: { screen: Part; go: (screen: Screen) => void }) => {
  const c = useColors();
  return (
    <View role="tablist" aria-label={t("Loan closure")} style={{ flexDirection: "row", gap: 2, padding: 3, borderRadius: 20, backgroundColor: c.well }}>
      {PARTS.map((x) => {
        const chosen = x.id === screen;
        return (
          <Spot key={x.id} id={`tab-${x.id}`} style={{ flexGrow: 1, flexShrink: 1 }}>
            <Touch
              kind="tick"
              role="tab"
              aria-label={t(x.label)}
              aria-selected={chosen}
              hitSlop={{ top: 5, bottom: 5 }}
              onPress={() => go(x.id)}
              style={{ minHeight: 34, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderRadius: 17, backgroundColor: chosen ? c.raised : undefined, boxShadow: chosen ? c.lift : undefined }}
            >
              <T size={13} weight={chosen ? 600 : 500} color={chosen ? "ink" : "muted"} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {t(x.label)}
              </T>
            </Touch>
          </Spot>
        );
      })}
    </View>
  );
};

/** Lets the page fade out behind the floating controls, or with `top` behind the phone's clock. */
const Fade = ({ top }: { top?: number }) => {
  const c = useColors();
  return (
    <Svg style={top ? { position: "absolute", top: 0, left: 0 } : { position: "absolute", inset: 0 }} width="100%" height={top ?? "100%"} pointerEvents="none" aria-hidden>
      <Defs>
        <LinearGradient id={top ? "fadeTop" : "fade"} x1="0" y1={top ? "1" : "0"} x2="0" y2={top ? "0" : "1"}>
          <Stop offset="0" stopColor={c.page} stopOpacity="0" />
          <Stop offset={top ? "0.35" : "0.6"} stopColor={c.page} stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={top ? "url(#fadeTop)" : "url(#fade)"} />
    </Svg>
  );
};

const Nav = ({ screen, go }: { screen: Tab; go: (screen: Screen) => void }) => {
  const c = useColors();
  const index = TABS.findIndex((x) => x.id === screen);
  const [width, setWidth] = useState(0);
  const step = Math.max(0, width - 8) / TABS.length;
  const { at, to } = useBead(index);
  const slide = useMemo(() => Animated.multiply(at, step), [at, step]);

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
          transform: [{ translateX: slide }],
        }}
      />
      {TABS.map((x, i) => {
        const chosen = x.id === screen;
        return (
          <Spot key={x.id} id={`main-${x.id}`} style={{ flex: 1 }}>
          <Touch
            kind="tick"
            role="tab"
            aria-label={t(x.label)}
            aria-selected={chosen}
            onPress={() => {
              to(i);
              go(x.id);
            }}
            style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name={x.icon} color={chosen ? c.onStrong : c.muted} />
            <T size={11} weight={500} color={chosen ? "onStrong" : "muted"} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {t(x.label)}
            </T>
          </Touch>
          </Spot>
        );
      })}
    </View>
  );
};
