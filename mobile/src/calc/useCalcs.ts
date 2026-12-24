import { useEffect, useMemo, useState } from "react";
import { calcOf, CALCS } from "./index";
import { addLent, eraseLent, readTyped, withoutLent, work, writeTyped, type CalcId } from "./kit";
import { readRules, writeRules, type Rules } from "./rules";

/** The society's rates and what was typed in each calculator. Both stay on the phone. */
export function useCalcs(open: string) {
  const [rules, setRules] = useState(readRules);
  const [typed, setTyped] = useState(() => readTyped(CALCS, rules));
  useEffect(() => writeRules(rules), [rules]);
  useEffect(() => writeTyped(typed), [typed]);

  const calc = calcOf(open);
  const mine = calc && typed[calc.id];
  const worked = useMemo(() => (calc ? work(calc, mine ?? {}, rules) : null), [calc, mine, rules]);

  return {
    rules,
    setRules: (change: (rules: Rules) => Rules) => setRules(change),
    typed,
    /** The open calculator with its values and answer. */
    calc,
    worked,
    edit: (id: CalcId, patch: Record<string, unknown>) =>
      setTyped((all) => {
        const c = calcOf(id)!;
        const before = all[id] ?? {};
        const full = c.change ? c.change(patch, { ...c.start(rules, before), ...before }) : patch;
        // Undefined means: go back to the usual value.
        const next = Object.entries({ ...before, ...full }).filter(([, value]) => value !== undefined);
        return { ...all, [id]: Object.fromEntries(next) };
      }),
    /** Takes figures over from a loan that was read from the server. */
    lend: addLent,
    /** After signing out: empties the calculators that got such figures. */
    dropLent: () => {
      const rest = withoutLent(typed);
      eraseLent();
      setTyped(rest);
    },
    /** Empties one calculator, and gives a way back. */
    clear: (id: CalcId) => {
      const before = typed;
      setTyped(({ [id]: _, ...rest }) => rest);
      return () => setTyped(before);
    },
  };
}
export type Calcs = ReturnType<typeof useCalcs>;
