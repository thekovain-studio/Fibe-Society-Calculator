import { useState } from "react";
import { Image, View } from "react-native";
import { APP_NAME, VERSION } from "../about";
import { t, type Lang } from "../i18n";
import type { Screen } from "../LoanApp";
import { fingerOn, turnFingerOff } from "../finger";
import { checkPin, hasPin, removePin } from "../lock";
import type { ServerState } from "../server/useServer";
import { Button, Card, Fields, Line, Section, Segmented, TextButton } from "../ui/controls";
import { feelOn, setFeel } from "../ui/feel";
import { ChoosePin, FingerSwitch, lockText } from "../ui/Lock";
import { PinPad } from "../ui/PinPad";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import type { ThemeName } from "../ui/theme";
import type { Loan } from "../useLoan";
import { PenaltyRules } from "./MonthsScreen";

export const SettingsScreen = ({
  loan,
  theme,
  onTheme,
  lang,
  onLang,
  onTour,
  onNew,
  onPrivacy,
  server,
  go,
}: {
  loan: Loan;
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  onTour: () => void;
  onNew: () => void;
  onPrivacy: () => void;
  server: ServerState;
  go: (screen: Screen) => void;
}) => {
  const { calc } = loan;
  return (
    <>
      <Spot id="settings">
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
        <Feedback />
      </Fields>
      </Spot>

      <Section
        title={t("Society server")}
        note={server.signedIn ? t("Signed in as {name}", { name: server.session!.name }) : t("Fills in a member's loan on the office Wi-Fi")}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button icon="server" label={server.signedIn ? server.server!.name : t("Connect")} onPress={() => go("server")} />
          {server.signedIn && <Button label={t("My profile")} onPress={() => go("profile")} />}
        </View>
      </Section>

      <AppLock needed={server.signedIn} minutes={server.server?.lockMinutes} />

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

      <Section title={t("How to use the app")} note={t("A short tour with an example loan. Your own loan is not changed")}>
        <View style={{ flexDirection: "row" }}>
          <Button icon="play" label={t("Show the tour")} onPress={onTour} />
        </View>
      </Section>

      <Section title={t("Something wrong?")} note={t("Tell the developers, and follow the answer")}>
        <View style={{ flexDirection: "row" }}>
          <Button icon="report" label={t("Report a problem")} onPress={() => go("report")} />
        </View>
      </Section>

      <Section title={t("Start again")} note={t("Saved loans are not affected")}>
        <View style={{ flexDirection: "row" }}>
          <Button kind="danger" label={t("Clear this loan")} onPress={onNew} />
        </View>
      </Section>

      <Section title={t("About")}>
        <Card style={{ alignItems: "center" }}>
          <Image
            source={require("../../assets/icon.png")}
            aria-hidden
            style={{ width: 72, height: 72, borderRadius: 18, marginBottom: 8 }}
          />
          <T weight={600} center>
            {APP_NAME}
          </T>
          <T size={12} color="muted" center>
            {t("Version {n}", { n: VERSION })}
          </T>
          {[
            "Designed and built by Kova Studios",
            "For estimates only. The society's own records decide",
          ].map((line) => (
            <T key={line} size={12} color="muted" center>
              {t(line)}
            </T>
          ))}
        </Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button label={t("What's new")} onPress={() => go("news")} />
          <Button label={t("Privacy policy")} onPress={onPrivacy} />
        </View>
      </Section>
    </>
  );
};

const Feedback = () => {
  const [on, setOn] = useState(feelOn);
  return (
    <Segmented<"on" | "off">
      label={t("Vibration")}
      help={t("A small tap you can feel when you press something")}
      value={on ? "on" : "off"}
      onChange={(next) => {
        setFeel(next === "on");
        setOn(next === "on");
      }}
      options={[
        { value: "on", label: t("On") },
        { value: "off", label: t("Off") },
      ]}
    />
  );
};

export const pinProblem = (waitSeconds: number) =>
  waitSeconds ? t("Too many tries. Wait {n} seconds", { n: waitSeconds }) : t("Wrong PIN. Try again");

/** Turns the PIN on (typed twice) or off (typed once). */
const AppLock = ({ needed, minutes }: { needed: boolean; minutes?: number }) => {
  const [on, setOn] = useState(hasPin);
  const [step, setStep] = useState<"idle" | "new" | "off">("idle");

  const turnOff = async (pin: string) => {
    const result = await checkPin(pin);
    if (!result.ok) return pinProblem(result.waitSeconds);
    if (fingerOn()) await turnFingerOff();
    await removePin();
    setOn(false);
    setStep("idle");
  };

  return (
    <Section
      title={t("App lock")}
      note={on ? `${t("PIN or fingerprint asked again")}: ${lockText(minutes)}` : t("Keep others out of your saved loans")}
    >
      <Card>
        {step === "idle" ? (
          <View style={{ gap: 14 }}>
            {on && <FingerSwitch />}
            {on && needed ? (
              <T size={12} color="muted">
                {t("The PIN stays on while you are signed in to the server")}
              </T>
            ) : (
              <View style={{ flexDirection: "row" }}>
                <Button label={t(on ? "Turn off the PIN" : "Set a PIN")} onPress={() => setStep(on ? "off" : "new")} />
              </View>
            )}
          </View>
        ) : (
          <View style={{ alignItems: "center", gap: 8 }}>
            {step === "off" ? (
              <PinPad title={t("Enter your PIN")} onPin={turnOff} />
            ) : (
              <ChoosePin
                onDone={() => {
                  setOn(true);
                  setStep("idle");
                }}
              />
            )}
            <TextButton label={t("Cancel")} onPress={() => setStep("idle")} />
          </View>
        )}
      </Card>
    </Section>
  );
};
