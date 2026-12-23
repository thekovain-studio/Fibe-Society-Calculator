import { useCallback, useEffect, useRef, useState } from "react";
import { getLang, longDate, setLang, t, type Lang } from "./i18n";
import type { SavedLoan } from "./loanForm";
import { makeStatementPdf, sharePdf } from "./pdf";
import { HomeScreen } from "./screens/HomeScreen";
import { LoanScreen } from "./screens/LoanScreen";
import { MonthsScreen } from "./screens/MonthsScreen";
import { SavedScreen } from "./screens/SavedScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { StatementScreen } from "./screens/StatementScreen";
import { copyText, statementFileName, statementSections, statementText } from "./statement";
import { applyTheme, savedTheme, type Theme } from "./theme";
import { Money } from "./ui/controls";
import { Icon, type IconName } from "./ui/Icon";
import { useLoan } from "./useLoan";

export type Tab = "home" | "loan" | "months" | "statement" | "saved";
type Screen = Tab | "settings";

/** What the screens can ask the app to do. */
export interface Actions {
  go: (tab: Tab) => void;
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
  { id: "statement", label: "Statement", icon: "statement" },
  { id: "saved", label: "Saved", icon: "saved" },
];

const TITLES: Record<Screen, string> = {
  home: "Loan closure",
  loan: "Loan details",
  months: "Unpaid months",
  statement: "Statement",
  saved: "Saved loans",
  settings: "Settings",
};

/**
 * Keeps the open screen in the browser history, so the phone's back button
 * returns home instead of closing the app.
 */
function useScreen() {
  const [screen, setScreen] = useState<Screen>("home");
  const current = useRef<Screen>("home");

  useEffect(() => {
    history.replaceState({ screen: "home" }, "");
    const onPop = (e: PopStateEvent) => {
      current.current = (e.state?.screen as Screen) ?? "home";
      setScreen(current.current);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((next: Screen) => {
    const from = current.current;
    if (next === from) return;
    // Set first, so a quick second tap is ignored and cannot go back twice.
    current.current = next;
    setScreen(next);
    // Home sits at the bottom, one tab above it, Settings above either.
    if (next === "home") history.back();
    else if (from === "home" || next === "settings") history.pushState({ screen: next }, "");
    else history.replaceState({ screen: next }, "");
  }, []);

  return { screen, go };
}

export default function LoanApp() {
  const loan = useLoan();
  const { screen, go } = useScreen();
  const [theme, setTheme] = useState<Theme>(savedTheme);
  const [lang, setLangState] = useState<Lang>(getLang);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [typing, setTyping] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [screen]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.undo ? 6000 : 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const cannotStore = () => setToast({ text: t("Could not save. The phone's storage may be full") });

  const actions: Actions = {
    go,
    copied,
    sharing,
    copy: async () => {
      if (!loan.ready) return;
      if (await copyText(statementText(loan.form, loan))) setCopied(true);
      else setToast({ text: t("Could not copy. Try again") });
    },
    share: async () => {
      if (!loan.ready || sharing) return;
      setSharing(true);
      const title = t("Loan closure statement");
      try {
        const pdf = await makeStatementPdf(
          title,
          statementSections(loan.form, loan),
          t("For estimates only. Not connected to the society ledger")
        );
        if ((await sharePdf(pdf, statementFileName(loan.form), title)) === "saved")
          setToast({ text: t("PDF saved to your downloads") });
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

  const isTextField = (el: EventTarget) => el instanceof HTMLInputElement && el.type !== "date";
  const tabIndex = TABS.findIndex((x) => x.id === screen);
  const subtitle =
    screen === "home" ? [loan.form.memberName, loan.form.loanNo].filter(Boolean).join(", ") : "";

  return (
    <div className="frame">
      <main
        ref={main}
        onFocus={(e) => isTextField(e.target) && setTyping(true)}
        onBlur={(e) => isTextField(e.target) && setTyping(false)}
      >
        <header className="top">
          {screen === "settings" && (
            <button type="button" className="round press" aria-label={t("Back")} onClick={() => history.back()}>
              <Icon name="back" />
            </button>
          )}
          <div className="top-title">
            <h1>{t(TITLES[screen])}</h1>
            {subtitle ? <p>{subtitle}</p> : screen === "home" && loan.ready && <p>{longDate(loan.form.asOfDate)}</p>}
          </div>
          {screen !== "settings" && (
            <button type="button" className="round press" aria-label={t("Settings")} onClick={() => go("settings")}>
              <Icon name="settings" />
            </button>
          )}
        </header>

        <div className="screen" key={screen}>
          {screen === "home" && <HomeScreen loan={loan} actions={actions} />}
          {screen === "loan" && <LoanScreen loan={loan} />}
          {screen === "months" && <MonthsScreen loan={loan} />}
          {screen === "statement" && <StatementScreen loan={loan} actions={actions} />}
          {screen === "saved" && <SavedScreen loan={loan} actions={actions} />}
          {screen === "settings" && (
            <SettingsScreen
              loan={loan}
              theme={theme}
              onTheme={setTheme}
              lang={lang}
              onLang={(next) => {
                setLang(next);
                setLangState(next);
              }}
              onNew={actions.startNew}
            />
          )}
        </div>
      </main>

      <div className={`dock ${typing ? "dock-typing" : ""}`}>
        {toast && (
          <div className="toast" role="status">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
              >
                {t("Undo")}
              </button>
            )}
          </div>
        )}

        {(screen === "loan" || screen === "months") && (
          <button type="button" className="live press" onClick={() => go("home")}>
            <span>{t("Amount to close")}</span>
            {loan.ready ? (
              <Money value={loan.calc.finalClosureAmount} />
            ) : (
              <span>{t(loan.problems.length ? "Correct the loan" : "Not ready yet")}</span>
            )}
          </button>
        )}

        {screen !== "settings" && !typing && (
          <div className="nav" role="navigation" aria-label={t("Main")}>
            <span className="nav-bead" style={{ transform: `translateX(${Math.max(0, tabIndex) * 100}%)` }} />
            {TABS.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-current={screen === x.id ? "page" : undefined}
                onClick={() => go(x.id)}
              >
                <Icon name={x.icon} />
                {t(x.label)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
