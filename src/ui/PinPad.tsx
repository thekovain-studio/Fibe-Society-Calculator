import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { Icon } from "./Icon";

const LENGTH = 4;

/** Four digits, checked as soon as the last one is in. `onPin` returns what went wrong, if anything. */
export const PinPad = ({
  title,
  onPin,
}: {
  title: string;
  onPin: (pin: string) => Promise<string | void> | string | void;
}) => {
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  // Kept in a ref so quick taps are never lost between renders.
  const pin = useRef("");
  const busy = useRef(false);

  const press = async (digit: string) => {
    if (busy.current || pin.current.length >= LENGTH) return;
    pin.current += digit;
    setCount(pin.current.length);
    setError("");
    if (pin.current.length < LENGTH) return;
    busy.current = true;
    const problem = await onPin(pin.current);
    pin.current = "";
    busy.current = false;
    setCount(0);
    setError(problem || "");
  };
  const erase = () => {
    if (busy.current) return;
    pin.current = pin.current.slice(0, -1);
    setCount(pin.current.length);
  };

  const keys = useRef({ press, erase });
  useEffect(() => {
    keys.current = { press, erase };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) keys.current.press(e.key);
      else if (e.key === "Backspace") keys.current.erase();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="pin">
      <h2>{title}</h2>
      <div className="pin-dots" role="img" aria-label={t("{n} of 4 digits entered", { n: count })}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <span key={i} className={i < count ? "on" : ""} />
        ))}
      </div>
      <p className="pin-error" role="alert">
        {error}
      </p>
      <div className="pin-keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} type="button" className="press" onClick={() => press(String(n))}>
            {n}
          </button>
        ))}
        <span />
        <button type="button" className="press" onClick={() => press("0")}>
          0
        </button>
        <button type="button" className="pin-erase press" aria-label={t("Erase digit")} onClick={erase}>
          <Icon name="back" />
        </button>
      </div>
    </div>
  );
};
