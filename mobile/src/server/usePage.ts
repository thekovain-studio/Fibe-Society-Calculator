import { useEffect, useRef, useState } from "react";
import { Refusal } from "./link";
import type { ServerState } from "./useServer";

export const NOT_YET = "The society's server does not have this yet. It comes with the server's next update";
export const NO_RIGHT = "Your user rights do not include this. Ask an administrator";

/** Reads something from the server when a screen opens or `key` changes. An empty key reads nothing. */
export function usePage<V>({ explain, signedIn }: ServerState, key: string, get: (signal: AbortSignal) => Promise<V>) {
  const [state, setState] = useState<{ key: string; data: V | null; problem: string }>({ key: "", data: null, problem: "" });
  const [again, setAgain] = useState(0);
  const latest = useRef(get);
  latest.current = get;

  useEffect(() => {
    if (!signedIn || !key) return;
    const stop = new AbortController();
    setState((x) => ({ key, data: x.key === key ? x.data : null, problem: "" }));
    latest.current(stop.signal).then(
      (data) => !stop.signal.aborted && setState({ key, data, problem: "" }),
      async (e) => {
        if (stop.signal.aborted) return;
        const problem = e instanceof Refusal && e.status === 404 ? NOT_YET : e instanceof Refusal && e.code === "MENU_RIGHT_REQUIRED" ? NO_RIGHT : await explain(e);
        if (!stop.signal.aborted) setState((x) => ({ ...x, problem }));
      }
    );
    return () => stop.abort();
  }, [again, explain, key, signedIn]);

  const mine = state.key === key;
  return { data: mine ? state.data : null, problem: mine ? state.problem : "", retry: () => setAgain((n) => n + 1) };
}
