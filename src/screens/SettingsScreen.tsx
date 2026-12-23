import { useState } from "react";
import { Line, Money, Section, Segmented } from "../ui/controls";
import type { Loan } from "../useLoan";
import { t, type Lang } from "../i18n";
import { canLock, checkPin, hasPin, removePin, setPin } from "../lock";
import type { Theme } from "../theme";
import { PinPad } from "../ui/PinPad";
import { PenaltyRules } from "./MonthsScreen";

export const SettingsScreen = ({
  loan,
  theme,
  onTheme,
  lang,
  onLang,
  onNew,
}: {
  loan: Loan;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  onNew: () => void;
}) => {
  const { calc } = loan;
  return (
    <>
      <Section>
        <div className="card fields">
          <Segmented<Theme>
            label={t("Appearance")}
            value={theme}
            onChange={onTheme}
            options={[
              { value: "light", label: t("Light") },
              { value: "dark", label: t("Dark") },
            ]}
          />
          <Segmented<Lang>
            label={lang === "hi" ? "भाषा (Language)" : "Language (भाषा)"}
            value={lang}
            onChange={onLang}
            options={[
              { value: "en", label: "English" },
              { value: "hi", label: "हिन्दी" },
            ]}
          />
        </div>
      </Section>

      <AppLock />

      <PenaltyRules />

      {loan.ready && (
        <Section title={t("Working figures")} note={t("For checking the calculation by hand")}>
          <div className="card lines">
            <Line label={t("Interest difference per month")} value={<Money value={calc.monthlyInterestDiff} />} />
            <Line label={t("Average principal left")} value={<Money value={calc.avgRemainingPrincipal} />} />
            <Line label={t("Principal still to come")} value={<Money value={calc.futurePrincipal} />} />
            <Line label={t("Payout slot months")} value={calc.delayMonths} />
            <Line label={t("All remaining EMIs")} value={<Money value={calc.remainingEmiTotal} />} />
            <Line label={t("Total taken off")} value={<Money value={calc.totalDeductions} />} />
          </div>
        </Section>
      )}

      <Section title={t("Start again")} note={t("Saved loans are not affected")}>
        <button type="button" className="button button-danger press" onClick={onNew}>
          {t("Clear this loan")}
        </button>
      </Section>

      <Section title={t("About")}>
        <div className="card about">
          <img src="./fibe-logo.svg" alt="Fibe Loan Management" />
          <p>{t("Fibe Technologies, version 1.0")}</p>
          <p>{t("Designed and built by Kova Studios")}</p>
          <p>{t("For estimates only. Not connected to the society ledger")}</p>
        </div>
      </Section>
    </>
  );
};

/** Turns the PIN on (typed twice) or off (typed once). */
const AppLock = () => {
  const [on, setOn] = useState(hasPin);
  const [step, setStep] = useState<"idle" | "first" | "again" | "off">("idle");
  const [first, setFirst] = useState("");
  if (!canLock()) return null;

  const onPin = async (pin: string) => {
    if (step === "first") {
      setFirst(pin);
      setStep("again");
    } else if (step === "again") {
      if (pin !== first) {
        setStep("first");
        return t("The two PINs are different. Start again");
      }
      await setPin(pin);
      setOn(true);
      setStep("idle");
    } else {
      const result = await checkPin(pin);
      if (!result.ok)
        return result.waitSeconds
          ? t("Too many tries. Wait {n} seconds", { n: result.waitSeconds })
          : t("Wrong PIN. Try again");
      removePin();
      setOn(false);
      setStep("idle");
    }
  };

  return (
    <Section title={t("App lock")} note={t(on ? "A PIN is asked for when the app opens" : "Keep others out of your saved loans")}>
      <div className="card">
        {step === "idle" ? (
          <button type="button" className="button button-plain press" onClick={() => setStep(on ? "off" : "first")}>
            {t(on ? "Turn off the PIN" : "Set a PIN")}
          </button>
        ) : (
          <>
            <PinPad
              title={t(step === "first" ? "Choose a 4-digit PIN" : step === "again" ? "Enter it again" : "Enter your PIN")}
              onPin={onPin}
            />
            <button type="button" className="text-button center" onClick={() => setStep("idle")}>
              {t("Cancel")}
            </button>
          </>
        )}
      </div>
    </Section>
  );
};
