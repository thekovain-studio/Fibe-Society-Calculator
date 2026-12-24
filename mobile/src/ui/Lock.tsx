import { useState } from "react";
import { View } from "react-native";
import { canUseFinger, fingerOn, turnFingerOff, turnFingerOn } from "../finger";
import { t } from "../i18n";
import { setPin, USUAL_LOCK_MINUTES } from "../lock";
import { Segmented } from "./controls";
import { feel } from "./feel";
import { PinPad } from "./PinPad";
import { T } from "./Text";

/** A new PIN, typed twice. */
export const ChoosePin = ({ onDone }: { onDone: () => void }) => {
  const [first, setFirst] = useState("");
  return (
    <PinPad
      title={t(first ? "Enter it again" : "Choose a 4-digit PIN")}
      onPin={async (pin) => {
        if (!first) return setFirst(pin);
        if (pin !== first) {
          setFirst("");
          return t("The two PINs are different. Start again");
        }
        await setPin(pin);
        onDone();
      }}
    />
  );
};

/** How often the PIN or fingerprint is asked for. */
export const lockText = (minutes = USUAL_LOCK_MINUTES) =>
  !minutes
    ? t("Every time the app opens")
    : minutes === 1440
      ? t("After 1 day")
      : minutes === 60
        ? t("After 1 hour")
        : minutes % 60
          ? t("After {n} minutes", { n: minutes })
          : t("After {n} hours", { n: minutes / 60 });

/** Turns opening with a fingerprint on or off. Left out on a phone that cannot do it safely. */
export const FingerSwitch = () => {
  const [on, setOn] = useState(fingerOn);
  const [able] = useState(canUseFinger);
  const [failed, setFailed] = useState(false);
  if (!able)
    return (
      <T size={12} color="muted">
        {t("To open with a fingerprint, add one in the phone's own settings first")}
      </T>
    );
  return (
    <View style={{ gap: 6 }}>
      <Segmented<"on" | "off">
        label={t("Open with fingerprint")}
        help={t("The PIN still works. The app never sees your fingerprint")}
        value={on ? "on" : "off"}
        onChange={async (next) => {
          setFailed(false);
          if (next === "off") {
            await turnFingerOff();
            return setOn(false);
          }
          if (on) return;
          const ok = await turnFingerOn(t("Confirm your fingerprint"));
          feel(ok ? "done" : "wrong");
          setOn(ok);
          setFailed(!ok);
        }}
        options={[
          { value: "on", label: t("On") },
          { value: "off", label: t("Off") },
        ]}
      />
      {failed && (
        <T role="alert" size={12} color="redText">
          {t("The fingerprint was not confirmed. Try again")}
        </T>
      )}
    </View>
  );
};
