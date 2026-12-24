import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { eraseLent } from "../calc/kit";
import { readRules, writeRulesFrom, type Rules } from "../calc/rules";
import { eraseServerLoans } from "../loanForm";
import { eraseCalendar } from "./calendar";
import { eraseReport } from "./reports";
import { feel } from "../ui/feel";
import { TICKS } from "../ui/Sonar";
import { readServerRules, rulesFrom } from "./data";
import { Refusal, type Found } from "./link";
import { problemText } from "./problems";
import { isOfficeAddress, search, tryAddress } from "./search";
import {
  approvePhone,
  forgetPhone,
  forgetServer,
  forgetSession,
  giveCode,
  hadSession,
  isPhoneRefused,
  keepServer,
  lookAgain,
  readPhone,
  readServer,
  readSession,
  signIn,
  signOut,
  type Look,
} from "./session";

export type Looking =
  | { state: "idle" | "searching" | "none" | "many" | "noWifi" }
  | { state: "found"; server: Found };

const OVER = "Your sign-in has ended. Sign in again";
/** Long enough to see that something is being searched, even when the answer comes at once. */
const LEAST = 2200;
/** After this long in the background the app connects again by itself. */
const AWAY = 5 * 60_000;
const load = () => ({ server: readServer(), phone: readPhone() !== null, session: readSession() });

/** Removes everything on the phone that was read from the server. */
export const eraseFromServer = () => {
  eraseServerLoans();
  eraseLent();
  eraseCalendar();
  eraseReport();
};

export function useServer({ setRules, onEnd }: { setRules: (change: (rules: Rules) => Rules) => void; onEnd: () => void }) {
  const [kept, setKept] = useState(load);
  const [looking, setLooking] = useState<Looking>({ state: "idle" });
  /** How much of the network was asked, 0 to 1. */
  const [progress, setProgress] = useState(0);
  const [challenge, setChallenge] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratesProblem, setRatesProblem] = useState("");
  const stop = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const ended = useRef(onEnd);
  ended.current = onEnd;

  const end = useCallback(async (forget: () => Promise<void>) => {
    await forget();
    eraseFromServer();
    ended.current();
    setKept(load());
  }, []);

  /** Turns a failure into words, and signs out when the server no longer accepts this person or phone. */
  const explain = useCallback(
    async (e: unknown): Promise<string> => {
      const text = problemText(e, "read");
      if (!(e instanceof Refusal) || !(isPhoneRefused(e) || e.status === 401)) return text;
      // Kept here too, because the page that asked closes with the sign-in.
      if (isPhoneRefused(e)) {
        await end(forgetPhone);
        setProblem(text);
        return text;
      }
      await end(forgetSession);
      setProblem(OVER);
      return OVER;
    },
    [end]
  );

  const getRates = useCallback(
    async (look: Look) => {
      try {
        const answer = await readServerRules(look);
        // An answer that cannot be used changes nothing.
        const next = rulesFrom(answer, readRules());
        writeRulesFrom(next);
        setRules(() => next);
        setRatesProblem("");
        // The server may have moved or changed the lock time.
        if (alive.current) setKept(load());
      } catch (e) {
        const text = await explain(e);
        if (alive.current && (look === true || (e instanceof Refusal && e.status))) setRatesProblem(text);
      }
    },
    [explain, setRules]
  );

  const signedIn = !!kept.server && kept.phone && !!kept.session;
  useEffect(() => {
    alive.current = true;
    if (hadSession() && !readSession()) end(forgetSession).then(() => setProblem(OVER));
    // Quietly: nobody has to connect or sign in again.
    else if (readServer() && readPhone() && readSession()) getRates("near");
    let left = 0;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") left = Date.now();
      else if (state === "active" && left && Date.now() - left > AWAY) {
        left = 0;
        lookAgain();
        if (readServer() && readPhone() && readSession()) getRates("near");
      }
    });
    return () => {
      listener.remove();
      alive.current = false;
      stop.current?.abort();
    };
    // Once, when the app opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settle = (found: Found[], wifi: boolean) => {
    if (found.length === 1) {
      feel("done");
      setLooking({ state: "found", server: found[0] });
    } else setLooking({ state: found.length ? "many" : wifi ? "none" : "noWifi" });
  };
  const run = async (work: (signal: AbortSignal) => Promise<{ wifi: boolean; found: Found[] }>) => {
    stop.current?.abort();
    const mine = (stop.current = new AbortController());
    setProblem("");
    setProgress(0);
    setLooking({ state: "searching" });
    const [result] = await Promise.all([work(mine.signal), new Promise((done) => setTimeout(done, LEAST))]);
    if (!mine.signal.aborted && alive.current) settle(result.found, result.wifi);
  };

  const attempt = async (during: "approve" | "signIn" | "code", work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      await work();
      feel("done");
    } catch (e) {
      feel("wrong");
      if (e instanceof Refusal && isPhoneRefused(e)) await end(forgetPhone);
      const text = problemText(e, during);
      if (during === "code" && (/took too long/.test(text) || /Too many/.test(text))) setChallenge("");
      setProblem(text);
    }
    setBusy(false);
  };

  return {
    ...kept,
    signedIn,
    looking,
    progress,
    problem,
    busy,
    ratesProblem,
    /** The second step of the sign-in is open. */
    needsCode: !!challenge,

    find: () => run((signal) => search({ signal, onStep: (p) => !signal.aborted && alive.current && setProgress(Math.floor(p * TICKS) / TICKS) })),
    findAt: (address: string) => {
      const host = address.trim();
      if (!isOfficeAddress(host)) return setProblem("Type an office address, such as 192.168.1.10");
      run(async (signal) => {
        const server = await tryAddress(host, signal);
        return { wifi: true, found: server ? [server] : [] };
      });
    },
    stopFinding: () => {
      stop.current?.abort();
      setLooking({ state: "idle" });
    },
    connect: () => {
      if (looking.state !== "found" || looking.server.tooOld) return;
      keepServer(looking.server);
      setLooking({ state: "idle" });
      setProblem("");
      setKept(load());
    },
    approve: (code: string, phoneName: string) =>
      attempt("approve", async () => {
        await approvePhone(code.toUpperCase().replace(/[^A-Z0-9]/g, ""), phoneName.trim());
        setKept(load());
      }),
    signIn: (username: string, password: string) =>
      attempt("signIn", async () => {
        const result = await signIn(username.trim(), password);
        if (result.next === "code") setChallenge(result.challenge);
        else if (result.next === "enrol") setProblem("Set up the authenticator app on the desktop first, then sign in here");
        else {
          setKept(load());
          getRates(false);
        }
      }),
    giveCode: (code: string) =>
      attempt("code", async () => {
        await giveCode(challenge, code.replace(/\s/g, ""));
        setChallenge("");
        setKept(load());
        getRates(false);
      }),
    cancelCode: () => {
      setChallenge("");
      setProblem("");
    },
    getRates: () => getRates(true),
    explain,
    signOut: () => end(signOut),
    /** Also forgets that this phone was approved. A new code is then needed. */
    remove: () =>
      end(async () => {
        await signOut();
        await forgetServer();
      }),
  };
}
export type ServerState = ReturnType<typeof useServer>;
