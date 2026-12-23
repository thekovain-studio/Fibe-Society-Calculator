import { useEffect, useState } from "react";
import { t } from "./i18n";
import LoanApp from "./LoanApp";
import { eraseEverything } from "./loanForm";
import { checkPin, hasPin } from "./lock";
import { applyTheme, savedTheme } from "./theme";
import { PinPad } from "./ui/PinPad";

/** Time in the background after which the PIN is asked for again. */
const LOCK_AFTER = 60_000;

export default function App() {
  const [locked, setLocked] = useState(hasPin);

  useEffect(() => {
    let hiddenAt = 0;
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER && hasPin()) setLocked(true);
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  return locked ? <LockScreen onOpen={() => setLocked(false)} /> : <LoanApp />;
}

const LockScreen = ({ onOpen }: { onOpen: () => void }) => {
  const [forgot, setForgot] = useState(false);
  useEffect(() => applyTheme(savedTheme()), []);

  const tryPin = async (pin: string) => {
    const result = await checkPin(pin);
    if (result.ok) return onOpen();
    return result.waitSeconds
      ? t("Too many tries. Wait {n} seconds", { n: result.waitSeconds })
      : t("Wrong PIN. Try again");
  };

  return (
    <div className="frame lock">
      {forgot ? (
        <div className="screen">
          <section className="card empty">
            <h1>{t("Forgot the PIN?")}</h1>
            <p>{t("The PIN cannot be recovered. You can only erase every loan on this phone and start again")}</p>
          </section>
          <button type="button" className="button button-main press" onClick={() => setForgot(false)}>
            {t("Try the PIN again")}
          </button>
          <button
            type="button"
            className="button button-danger press"
            onClick={() => {
              eraseEverything();
              onOpen();
            }}
          >
            {t("Erase all loans")}
          </button>
        </div>
      ) : (
        <>
          <PinPad title={t("Enter your PIN")} onPin={tryPin} />
          <button type="button" className="text-button" onClick={() => setForgot(true)}>
            {t("Forgot the PIN?")}
          </button>
        </>
      )}
    </div>
  );
};
