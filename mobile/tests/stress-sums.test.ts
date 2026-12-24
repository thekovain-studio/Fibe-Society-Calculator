/** Hard use of the calculations: random loans and everything a person can type. */
import fc from "fast-check";
import { CALCS } from "../src/calc";
import { isShown, work, type Field } from "../src/calc/kit";
import { usualRules, type Rules } from "../src/calc/rules";
import { evaluate } from "../src/closing";
import { emptyForm } from "../src/loanForm";
import { badNumber } from "./badNumber";

beforeEach(() => localStorage.clear());

/* ---------- 1. The closing amount again, in whole numbers without rounding noise ---------- */
type Q = [bigint, bigint];
const add = (a: Q, b: Q): Q => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
const mul = (a: Q, b: Q): Q => [a[0] * b[0], a[1] * b[1]];
const neg = (a: Q): Q => [-a[0], a[1]];
const q = (n: number, d = 1): Q => [BigInt(Math.round(n)), BigInt(d)];
const floor = ([n, d]: Q) => (n >= 0n ? n / d : -((-n + d - 1n) / d));
const half = (a: Q) => floor(add(a, [1n, 2n]));
const paisa = (a: Q): Q => [half(mul(a, [100n, 1n])), 100n];
const rupee = (a: Q, m: string): Q => [m === "FLOOR" ? floor(a) : m === "CEIL" ? -floor(neg(a)) : half(a), 1n];
const max0 = (a: Q): Q => (a[0] > 0n ? a : [0n, 1n]);
const num = ([n, d]: Q) => Number(n) / Number(d);

const exact = (f: { n: number; monthly: number; paid: number; rate: number; slot: 1 | 2; mode: string; late: number[]; day: number }) => {
  const P = q(f.monthly, 100), r = q(f.rate, 120000), owed = mul(P, q(f.n - f.paid));
  const whole = paisa(mul(mul(r, P), q((f.n * (f.n + 1)) / 2)));
  const delay = paisa(mul(mul(mul(P, q(f.n)), r), q(f.slot)));
  const mi = rupee(mul(add(whole, delay), [1n, BigInt(f.n)]), f.mode);
  let pen: Q = [0n, 1n];
  for (const m of f.late) pen = add(pen, m ? paisa(mul(P, q(125 * m, 10000))) : f.day > 15 ? paisa(mul(P, q(25, 10000))) : [0n, 1n]);
  const u = f.late.length, due = mul(P, q(u)), left = max0(add(owed, neg(due))), fut = Math.max(0, f.n - f.paid - u);
  const avg = paisa(mul(paisa(mul(add(left, P), [1n, 2n])), r));
  const early: Q = fut ? rupee(mul(paisa(add(mi, neg(avg))), q(fut)), f.mode) : [0n, 1n];
  const gross = rupee(add(add(mul(mi, q(u)), early), pen), f.mode);
  return num(rupee(add(owed, max0(gross)), f.mode));
};

it("the closing amount is right for 60,000 loans, worked out a second way", () => {
  let off = 0;
  const seen: string[] = [];
  fc.assert(
    fc.property(
      fc.record({
        n: fc.integer({ min: 1, max: 360 }), monthly: fc.oneof(fc.integer({ min: 1, max: 100_000 }).map((x) => x * 100), fc.integer({ min: 100, max: 9_000_000 })),
        paid: fc.nat(359), rate: fc.integer({ min: 0, max: 3600 }), slot: fc.constantFrom<1 | 2>(1, 2), mode: fc.constantFrom("NEAREST", "FLOOR", "CEIL"),
        late: fc.uniqueArray(fc.nat(24), { maxLength: 10 }), day: fc.integer({ min: 1, max: 28 }),
      }),
      (x) => {
        const f = { ...x, paid: Math.min(x.paid, x.n - 1) };
        f.late = f.late.slice(0, f.n - f.paid);
        const key = (m: number) => { const i = 2026 * 12 + 10 - m; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; };
        const got = evaluate({
          ...emptyForm(), loanAmt: (f.n * f.monthly) / 100, monthlyPrincipal: f.monthly / 100, outstandingPrincipal: ((f.n - f.paid) * f.monthly) / 100, annualRate: f.rate / 100,
          slot: f.slot, roundingMode: f.mode as never, asOfDate: `2026-11-${String(f.day).padStart(2, "0")}`, unpaidMonths: f.late.map(key),
        });
        const want = exact(f);
        const diff = Math.abs(got.calc.finalClosureAmount - want);
        if (diff > 0) { off++; if (seen.length < 5) seen.push(`${JSON.stringify(f)} got ${got.calc.finalClosureAmount} exact ${want}`); }
        return got.ready && diff <= Math.max(1, f.n); // A paisa per month can become a rupee per rounding, never more.
      }
    ),
    { numRuns: 60_000, endOnFailure: true }
  );
  process.stdout.write(`\n[closing] differs from exact arithmetic in ${off} of 60000\n${seen.join("\n")}\n`);
});

/* ---------- 2. Every calculator with anything a person can type ---------- */
const date = fc.integer({ min: 0, max: 40_000 }).map((d) => new Date(Date.UTC(1990, 0, 1 + d)).toISOString().slice(0, 10));
const money = fc.oneof(fc.constantFrom(0, 0.01, 1, 999_999_999, 999_999_999.99), fc.integer({ min: 0, max: 99_999_999_999 }).map((x) => x / 100), fc.nat(500_000));
const valueOf = (f: Field): fc.Arbitrary<unknown> => {
  switch (f.kind) {
    case "amount": return money;
    case "percent": return fc.oneof(fc.constantFrom(0, f.max), fc.integer({ min: 0, max: f.max * 100 }).map((x) => x / 100));
    case "count": return fc.oneof(fc.constantFrom(0, 1, f.max), fc.nat(Math.min(f.max, 5000)));
    case "date": return date;
    case "month": return fc.integer({ min: 1990 * 12, max: 2090 * 12 });
    case "year": return fc.integer({ min: 1990, max: 2090 });
    case "choice": return fc.constantFrom(...f.options.map((o) => o.value));
    case "movements": return fc.array(fc.record({ date, amount: money, type: fc.constantFrom(...f.options.map((o) => o.value)) }), { maxLength: 30 });
    case "rdMonths": return fc.array(fc.record({ state: fc.constantFrom("ON", "LATE", "NOT"), paidOn: date }), { minLength: 12, maxLength: 12 });
    case "balances": return fc.array(money, { minLength: 12, maxLength: 12 });
  }
};
const pct = fc.integer({ min: 0, max: 10_000 }).map((x) => x / 100);
const day = fc.integer({ min: 0, max: 31 });
const loanRules = fc.record({ rate: pct, maxAmount: money, maxMonths: fc.nat(600), graceDay: day, lateFee: pct, penaltyRate: pct });
const anyRules: fc.Arbitrary<Rules> = fc.record({
  loans: fc.record({ RLN: loanRules, ALN: loanRules, ELN: loanRules }), slot: fc.record({ startDay: day, endDay: day }), rounding: fc.constantFrom("NEAREST", "FLOOR", "CEIL"),
  eligibility: fc.record({ limit: money, rdPercent: pct, sharePercent: pct, shortfall: fc.constantFrom("DEDUCT", "BLOCK", "IGNORE") }),
  rd: fc.record({ rate: pct, minBalance: money }), againstRd: fc.record({ percent: pct, ceiling: money }), savingsRate: pct,
});
describe.each(CALCS.map((c) => [c.id, c] as const))("%s", (_, calc) => {
  it("gives a finite answer or says why not, for 2,500 random entries", () => {
    const fields = calc.sections.flatMap((s) => s.fields);
    let slowest = 0, answers = 0;
    fc.assert(
      fc.property(fc.record(Object.fromEntries(fields.map((f) => [f.key, valueOf(f)])), { requiredKeys: [] }), fc.oneof(fc.constant(usualRules()), anyRules), (typed, rules) => {
        const t0 = performance.now();
        const w = work(calc, typed as Record<string, unknown>, rules);
        slowest = Math.max(slowest, performance.now() - t0);
        fields.forEach((f) => isShown(f, w.values));
        if (!w.result) return;
        answers++;
        const bad = badNumber(w.result);
        if (bad) throw new Error(bad);
      }),
      { numRuns: 2500, endOnFailure: true }
    );
    process.stdout.write(`[${calc.id}] ${answers} answers, slowest ${slowest.toFixed(0)} ms\n`);
    expect(slowest).toBeLessThan(500);
  });
});
