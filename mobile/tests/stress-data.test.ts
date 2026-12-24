/** Hard use of what comes from outside: damaged storage and answers a server should never give. */
import fc from "fast-check";
import { CALCS } from "../src/calc";
import { readTyped } from "../src/calc/kit";
import { readRules, usualRules } from "../src/calc/rules";
import { closeLater, compare, evaluate } from "../src/closing";
import { backupText, emptyForm, readBackup, readDraft, readSavedLoans, type LoanForm } from "../src/loanForm";
import { eventsFrom, keptPage } from "../src/server/calendar";
import { fillLoan, memberFrom, rulesFrom } from "../src/server/data";
import * as desk from "../src/server/desk";
import { Refusal } from "../src/server/link";
import { practice, PRACTICE_CODE } from "../tools/practice";
import { badNumber } from "./badNumber";

beforeEach(() => localStorage.clear());

/* ---------- 3. Damaged storage ---------- */
const KEYS = ["fibe-loan", "fibe-loans", "fibe-calcs", "fibe-rules", "fibe-calendar", "fibe-lent", "fibe-report", "fibe-rules-from"];
const spoil = (value: unknown): fc.Arbitrary<unknown> => {
  const paths: string[][] = [];
  const walk = (x: unknown, at: string[]) => { if (at.length) paths.push(at); if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) walk(v, [...at, k]); };
  walk(value, []);
  const junk = fc.oneof(fc.constantFrom<unknown>(null, "", "abc", -1, 1e308, "12", true, [], {}, "2026-99-99", "2026-00", "__drop__"), fc.jsonValue());
  return fc.array(fc.tuple(fc.constantFrom(...paths), junk), { minLength: 1, maxLength: 3 }).map((changes) => {
    const copy = JSON.parse(JSON.stringify(value));
    for (const [path, v] of changes) {
      let o = copy;
      for (const k of path.slice(0, -1)) o = o?.[k];
      if (o && typeof o === "object") { if (v === "__drop__") delete o[path[path.length - 1]]; else o[path[path.length - 1]] = structuredClone(v); }
    }
    // As it would arrive: written out and read again.
    return JSON.parse(JSON.stringify(copy));
  });
};
const LOAN: LoanForm = { ...emptyForm(), loanAmt: 300000, monthlyPrincipal: 5000, outstandingPrincipal: 200000, unpaidMonths: ["2026-09"], paidOverrides: { "2026-09": 100 }, asOfDate: "2026-11-13" };
it("damaged storage never stops the app from opening", () => {
  fc.assert(
    fc.property(fc.constantFrom(...KEYS), fc.oneof(fc.string(), fc.jsonValue().map((x) => JSON.stringify(x))), (key, text) => {
      localStorage.setItem(key, text);
      readDraft(); readSavedLoans(); readTyped(CALCS, readRules()); readRules(); keptPage("upcoming?days=180");
      localStorage.clear();
    }),
    { numRuns: 4000 }
  );
});
it("a changed backup is refused or gives loans that work", () => {
  const file = { kind: "society-loan-backup", version: 1, savedOn: "2026-11-13", loans: [{ id: "a", savedOn: "2026-11-13", form: LOAN }] };
  let taken = 0;
  fc.assert(
    fc.property(spoil(file), (x) => {
      const loans = readBackup(JSON.stringify(x));
      if (!loans) return;
      taken++;
      for (const { form } of loans) {
        const e = evaluate(form);
        const bad = badNumber(e) ?? badNumber(closeLater(form)) ?? badNumber(compare(form));
        if (bad) throw new Error(bad);
      }
    }),
    { numRuns: 6000 }
  );
  process.stdout.write(`[backup] ${taken} of 6000 damaged files still usable\n`);
});

/* ---------- 4. What the server says ---------- */
const server = practice();
const h: Record<string, string> = {};
const get = (path: string) => (server.answer("GET", `/api/v1/staff-app/${path}`, h).body as { data: unknown }).data;
h["x-staff-phone"] = ((server.answer("POST", "/api/v1/staff-app/pair", h, { code: PRACTICE_CODE }).body as never as { data: { phoneSecret: string } }).data).phoneSecret;
const good = server.answer("POST", "/api/v1/auth/login", h, { username: "staff", password: "practice" }).body as never as { data: { accessToken: string } };
h.authorization = `Bearer ${good.data.accessToken}`;
const READERS: Array<[string, unknown, (x: unknown) => unknown]> = [
  ["member", get("members/1001"), (x) => { const m = memberFrom(x); m.loans.forEach((l) => { const f = fillLoan(emptyForm(), m, l); const b = badNumber(evaluate(f)) ?? badNumber(closeLater(f)); if (b) throw new Error(b); }); return m; }],
  ["rules", get("rules"), (x) => rulesFrom(x, usualRules())],
  ["eligibility", get("members/1001/eligibility?loanType=RLN&amount=50000"), desk.eligibilityFrom],
  ["saakh", get("members/1001/saakh"), desk.saakhFrom],
  ["status", get("members/1001/status"), desk.statusFrom],
  ["ledger", get("members/1001/ledger?from=2020-01-01&to=2030-01-01"), desk.ledgerFrom],
  ["notices", get("notices"), desk.noticesFrom],
  ["alerts", get("alerts"), desk.alertsFrom],
  ["retiring", get("retiring?category=upcoming&months=12"), desk.retireesFrom],
  ["insurance", get("insurance"), desk.insuranceFrom],
  ["figures", get("figures"), desk.figuresFrom],
  ["calendar", get("calendar/upcoming?days=180"), eventsFrom],
];
describe.each(READERS)("a wrong %s answer", (_, sample, readIt) => {
  it("is refused in an orderly way, never a crash or a false number", () => {
    readIt(sample);
    fc.assert(
      fc.property(fc.oneof(spoil(sample), fc.jsonValue()), (x) => {
        try {
          const bad = badNumber(readIt(x));
          if (bad && !JSON.stringify(x).match(/NaN|undefined|Infinity|\[object/)) throw new Error(bad);
        } catch (e) {
          if (!(e instanceof Refusal)) throw e;
        }
      }),
      { numRuns: 3000 }
    );
  });
});

/* ---------- 5. Faults that were found this way ---------- */
const backupWith = (change: Partial<LoanForm>) => readBackup(backupText([{ id: "a", savedOn: "2026-11-13", form: { ...LOAN, ...change } }]));
it("refuses a backup with an impossible amount or date, and takes the largest that can be typed", () => {
  expect(backupWith({})).toHaveLength(1);
  expect(backupWith({ loanAmt: 999_999_999.99 })).toHaveLength(1);
  expect(backupWith({ loanAmt: 1e156 })).toBeNull();
  expect(backupWith({ asOfDate: "2026-99-99" })).toBeNull();
  expect(backupWith({ unpaidMonths: ["2026-13"] })).toBeNull();
});
it("lists a loan with an impossible amount as unclear", () => {
  const x = get("members/1001") as { loans: object[] };
  const member = memberFrom({ ...x, loans: x.loans.map((l) => ({ ...l, closingAmount: 1e308, amount: 1e308 })) });
  expect(member.loans).toHaveLength(0);
  expect(member.unclear).toHaveLength(1);
});
it("leaves out an event without a readable title, and a note that is not text", () => {
  const event = { id: 1, title: "Audit", startDate: "2026-12-24" };
  expect(eventsFrom([{ ...event, type: { toString: 0 } }, { ...event, type: "toString" }])).toMatchObject([{ kind: "OTHER" }, { kind: "OTHER" }]);
  expect(eventsFrom([{ ...event, title: {} }, { ...event, internalNote: {}, message: [] }])).toMatchObject([{ title: "Audit", note: "", message: "" }]);
});
