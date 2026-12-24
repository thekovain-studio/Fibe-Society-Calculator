import { evaluate, MIN_KEPT, type Adjustment, type Evaluation } from "./closing";
import { round2, type CalculationResult } from "./loanEngine";
import { freshen, type LoanForm, type SavedLoan } from "./loanForm";

export type Part = "principal" | "interest" | "penalty";

/** The closing amount split into parts that add up to it exactly. */
export const splitAmount = (calc: CalculationResult): Array<{ part: Part; value: number }> => {
  const interestAndPenalty = Math.max(0, round2(calc.finalClosureAmount - calc.netClosurePrincipal));
  const penalty = Math.min(calc.totalPenalty, interestAndPenalty);
  const parts: Array<{ part: Part; value: number }> = [
    { part: "principal", value: round2(calc.finalClosureAmount - interestAndPenalty) },
    { part: "interest", value: round2(interestAndPenalty - penalty) },
    { part: "penalty", value: penalty },
  ];
  return parts.filter((x) => x.value > 0);
};

/** Shares `count` marks between the values. Anything above zero keeps at least one. */
export const shareMarks = (values: number[], count: number): number[] => {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const marks = values.map((v) => (v > 0 ? Math.max(1, Math.round((v / total) * count)) : 0));
  marks[marks.indexOf(Math.max(...marks))] += count - marks.reduce((a, b) => a + b, 0);
  return marks;
};

export interface Step {
  id:
    | "principal"
    | "early"
    | "unpaid"
    | "penalty"
    | "off"
    | "rounding"
    | "close"
    | "rd"
    | "share"
    | "pays";
  value: number;
  /** Where the bar for this step begins. Totals begin at zero. */
  from: number;
  total?: boolean;
}

/** From the principal owed to what the member pays, one step at a time. */
export const amountSteps = ({ calc, adjustment, hasBalances }: Evaluation): Step[] => {
  const steps: Step[] = [];
  let running = 0;
  const add = (id: Step["id"], value: number) => {
    if (value === 0 && id !== "principal") return;
    steps.push({ id, value, from: running });
    running = round2(running + value);
  };
  const total = (id: Step["id"], value: number) => {
    steps.push({ id, value, from: 0, total: true });
    running = value;
  };
  add("principal", calc.grossClosurePrincipal);
  add("early", calc.apInterest);
  add("unpaid", calc.nrInterest);
  add("penalty", calc.totalPenalty);
  // What really came off: a deduction can never take more than there is.
  add(
    "off",
    -round2(
      calc.grossClosurePrincipal -
        calc.netClosurePrincipal +
        (calc.grossInterestPayable - calc.netClosureInterest)
    )
  );
  add("rounding", round2(calc.finalClosureAmount - running));
  total("close", calc.finalClosureAmount);
  if (hasBalances) {
    add("rd", -adjustment.fromRd);
    add("share", -adjustment.fromShare);
    total("pays", adjustment.payable);
  }
  return steps;
};

/** Principal owed after `month` instalments, on the agreed schedule. */
export const principalAfter = (loanAmt: number, n: number, month: number) =>
  round2(Math.max(0, loanAmt * (1 - month / n)));

/** Real interest for one instalment (1 is the first), on the balance owed before it. */
export const realInterest = (loanAmt: number, calc: CalculationResult, month: number) =>
  round2(principalAfter(loanAmt, calc.n, month - 1) * calc.monthlyRate);

export type BalancePart = "used" | "held" | "kept" | "left";

/** What happens to the member's RD and shares. The parts of each add up to its balance. */
export const balanceUse = (form: LoanForm, { fromRd, fromShare }: Adjustment) => {
  const split = (id: "rd" | "share", total: number, used: number, locked: number) => {
    const held = Math.min(locked, round2(total - used));
    const kept = Math.min(MIN_KEPT, round2(total - used - held));
    const parts: Array<{ part: BalancePart; value: number }> = [
      { part: "used", value: used },
      { part: "held", value: held },
      { part: "kept", value: kept },
      { part: "left", value: round2(total - used - held - kept) },
    ];
    return { id, total, parts: parts.filter((x) => x.value > 0) };
  };
  return [split("rd", form.rdBalance, fromRd, form.rdLocked), split("share", form.shareBalance, fromShare, 0)].filter(
    (x) => x.total > 0
  );
};

/** Every saved loan that can be closed, largest first, and what they add up to. */
export const overview = (saved: SavedLoan[]) => {
  const sums: Record<Part, number> = { principal: 0, interest: 0, penalty: 0 };
  let total = 0;
  const loans = saved.flatMap(({ id, form: stored, savedOn }) => {
    const form = freshen(stored, savedOn);
    const { ready, calc } = evaluate(form);
    if (!ready) return [];
    for (const x of splitAmount(calc)) sums[x.part] = round2(sums[x.part] + x.value);
    total = round2(total + calc.finalClosureAmount);
    return [{ id, form, amount: calc.finalClosureAmount }];
  });
  loans.sort((a, b) => b.amount - a.amount);
  const parts = (Object.keys(sums) as Part[]).map((part) => ({ part, value: sums[part] })).filter((x) => x.value > 0);
  return { total, parts, loans };
};
