import { useState } from "react";
import { Image, View } from "react-native";
import { t, type Lang } from "../i18n";
import { checkPin, hasPin, removePin, setPin } from "../lock";
import { Button, Card, Fields, Line, Section, Segmented, TextButton } from "../ui/controls";
import { PinPad } from "../ui/PinPad";
import { Money, T } from "../ui/Text";
import type { ThemeName } from "../ui/theme";
import type { Loan } from "../useLoan";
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
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  onNew: () => void;
}) => {
  const { calc } = loan;
  return (
    <>
      <Fields>
        <Segmented<ThemeName>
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
      </Fields>

      <AppLock />

      <PenaltyRules />

      {loan.ready && (
        <Section title={t("Working figures")} note={t("For checking the calculation by hand")}>
          <Card style={{ paddingVertical: 8 }}>
            <Line label={t("Interest difference per month")} value={<Money value={calc.monthlyInterestDiff} />} />
            <Line label={t("Average principal left")} value={<Money value={calc.avgRemainingPrincipal} />} />
            <Line label={t("Principal still to come")} value={<Money value={calc.futurePrincipal} />} />
            <Line label={t("Payout slot months")} value={String(calc.delayMonths)} />
            <Line label={t("All remaining EMIs")} value={<Money value={calc.remainingEmiTotal} />} />
            <Line label={t("Total taken off")} value={<Money value={calc.totalDeductions} />} />
          </Card>
        </Section>
      )}

      <Section title={t("Start again")} note={t("Saved loans are not affected")}>
        <View style={{ flexDirection: "row" }}>
          <Button kind="danger" label={t("Clear this loan")} onPress={onNew} />
        </View>
      </Section>

      <Section title={t("About")}>
        <Card style={{ alignItems: "center" }}>
          <Image
            source={require("../../assets/icon.png")}
            aria-label="Fibe Loan Management"
            style={{ width: 72, height: 72, borderRadius: 18, marginBottom: 8 }}
          />
          {[
            "Fibe Technologies, version 1.0",
            "Designed and built by Kova Studios",
            "For estimates only. Not connected to the society ledger",
          ].map((line) => (
            <T key={line} size={12} color="muted" center>
              {t(line)}
            </T>
          ))}
        </Card>
      </Section>
    </>
  );
};

export const pinProblem = (waitSeconds: number) =>
  waitSeconds ? t("Too many tries. Wait {n} seconds", { n: waitSeconds }) : t("Wrong PIN. Try again");

/** Turns the PIN on (typed twice) or off (typed once). */
const AppLock = () => {
  const [on, setOn] = useState(hasPin);
  const [step, setStep] = useState<"idle" | "first" | "again" | "off">("idle");
  const [first, setFirst] = useState("");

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
      if (!result.ok) return pinProblem(result.waitSeconds);
      await removePin();
      setOn(false);
      setStep("idle");
    }
  };

  return (
    <Section
      title={t("App lock")}
      note={t(on ? "A PIN is asked for when the app opens" : "Keep others out of your saved loans")}
    >
      <Card>
        {step === "idle" ? (
          <View style={{ flexDirection: "row" }}>
            <Button label={t(on ? "Turn off the PIN" : "Set a PIN")} onPress={() => setStep(on ? "off" : "first")} />
          </View>
        ) : (
          <View style={{ alignItems: "center", gap: 8 }}>
            <PinPad
              title={t(step === "first" ? "Choose a 4-digit PIN" : step === "again" ? "Enter it again" : "Enter your PIN")}
              onPin={onPin}
            />
            <TextButton label={t("Cancel")} onPress={() => setStep("idle")} />
          </View>
        )}
      </Card>
    </Section>
  );
};
