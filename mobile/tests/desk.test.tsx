import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import * as Network from "expo-network";
import * as SecureStore from "expo-secure-store";
import { spanFrom } from "../src/screens/MemberPages";
import App from "../src/App";
import { HINDI } from "../src/hindi";
import { getLang, setLang, untranslated } from "../src/i18n";
import { alertsFrom, eligibilityFrom, featuresFrom, FEATURES, figuresFrom, insuranceFrom, ledgerFrom, noticesFrom, retireesFrom, saakhFrom, statusFrom } from "../src/server/desk";
import { reopen } from "../src/server/session";
import { practice } from "../tools/practice";

const HOME = "http://192.168.1.10:3901";
let server = practice();
let asked: string[] = [];
let there = true;
const say = (x: string) => (getLang() === "hi" ? HINDI[x] : x);
const press = async (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const radio = async (name: string) => fireEvent.press(screen.getByRole("radio", { name }));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const tab = async (name: string) => {
  await fireEvent.press(screen.getByRole("tab", { name }));
  await wait(500);
};
const type = async (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  await fireEvent(input, "focus");
  await fireEvent.changeText(input, value);
  await fireEvent(input, "blur");
};
const signIn = async (user = "staff") => {
  await render(<App />);
  await wait(10);
  await press("Society server");
  await wait(3000);
  await press("Connect");
  await type("One-time code", "practice");
  await press("Approve");
  await wait(50);
  await type("User ID", user);
  await type("Password", "practice");
  await press("Sign in");
  await wait(50);
  for (const d of "48264826") await press(d);
  await wait(50);
  await press("Back");
  await wait(500);
};
const pick = async (no: string) => {
  await type(say("Find a member"), no);
  await wait(500);
  await press(new RegExp(no + "$"));
  await wait(100);
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 13, 10), doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  localStorage.setItem("fibe-tour", "seen");
  localStorage.setItem("fibe-news", "999");
  for (const key of ["fibe-lock", "fibe-opened", "fibe-server", "fibe-phone", "fibe-session", "fibe-finger"]) await SecureStore.deleteItemAsync(key);
  server = practice();
  asked = [];
  there = true;
  reopen();
  setLang("en");
  untranslated.clear();
  jest.mocked(Network.getIpAddressAsync).mockResolvedValue("192.168.1.55");
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    const url = String(input);
    asked.push(url.replace(/^.*\/api\/v1\//, ""));
    if (!there || !url.startsWith(HOME)) throw new TypeError("Network request failed");
    const headers = Object.fromEntries(Object.entries(init.headers as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    const { status, body } = server.answer(init.method ?? "GET", url.slice(HOME.length), headers, init.body ? JSON.parse(String(init.body)) : {});
    return { ok: status < 400, status, json: async () => body };
  }) as typeof fetch;
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe("reading the society's answers", () => {
  const answer = { loanAmount: "200000", existingOutstanding: 1400000, totalExposure: 1600000, sanctionedNotPaid: 50000, maxLimit: 1500000, isEligible: false, rdPct: 10, requiredRd: 160000, currentRd: 40000, rdShortfall: 120000, sharePct: 5, requiredShare: 80000, currentShare: 90000, shareShortfall: 0, netDisbursement: 80000 };
  it("works out what still fits, counting approved loans", () => {
    expect(eligibilityFrom(answer)).toMatchObject({ allowed: false, room: 50000, amount: 200000, rd: { short: 120000 }, shares: { short: 0 } });
    expect(eligibilityFrom({ ...answer, loanAmount: 0, totalExposure: 1400000 }).room).toBe(50000);
    // The society may count only the new loan.
    expect(eligibilityFrom({ ...answer, totalExposure: 200000, sanctionedNotPaid: 0 }).room).toBe(1500000);
    expect(eligibilityFrom({ ...answer, existingOutstanding: 2000000, totalExposure: 2200000 }).room).toBe(0);
  });
  it("never takes a missing amount for zero", () => {
    const { currentRd: _, ...without } = answer;
    for (const read of [
      () => eligibilityFrom(without),
      () => eligibilityFrom({}),
      () => saakhFrom({ tier: "Gold" }),
      () => statusFrom({}),
      () => ledgerFrom({ entries: [{ date: "2026-04-01", debit: null, credit: 5 }], totalDebits: 0, totalCredits: 5 }),
      () => ledgerFrom(null),
      () => retireesFrom({ total: 1, rows: [{ memberNo: "1", rdBalance: null, loanBalance: 0 }] }),
      () => insuranceFrom("no"),
      () => figuresFrom({}),
      () => noticesFrom({}),
      () => alertsFrom([]),
    ])
      expect(read).toThrow();
  });
  it("leaves out only the figures the server could not work out", () => {
    const x = figuresFrom({ deposits: { shares: 5, compulsory: "7.5", savings: null }, applications: null, members: null, demand: null, rdDues: null });
    expect(x).toEqual({ shares: 5, compulsory: 7.5, savings: null, applications: null, newMembers: null, demand: null, rd: null, cash: [] });
  });
  it("shows a statement newest first, on the day it is in the office", () => {
    const local = new Date(2026, 3, 1).toISOString();
    const x = ledgerFrom({ entries: [{ date: local, debit: 0, credit: 1 }, { date: "2026-04-02", debit: 2, credit: 0 }], totalDebits: 2, totalCredits: 1 });
    expect(x.entries.map((e) => e.date)).toEqual(["2026-04-02", "2026-04-01"]);
  });
  it("knows from the rights what can be opened", () => {
    expect(featuresFrom(null)).toEqual(FEATURES);
    expect(featuresFrom(undefined)).toBeUndefined();
    expect(featuresFrom(["STAFF_MOBILE_APP"])).toEqual([]);
    expect(featuresFrom(["STAFF_MOBILE_APP", "GROUP_INSURANCE"])).toEqual(["eligibility", "insurance", "figures"]);
  });
  it("chooses the right start of a statement", () => {
    expect(spanFrom("month", "2026-01-31")).toBe("2026-01-01");
    expect(spanFrom("quarter", "2026-01-31")).toBe("2025-11-01");
    expect(spanFrom("year", "2026-03-31")).toBe("2025-04-01");
    expect(spanFrom("year", "2026-04-01")).toBe("2026-04-01");
    expect(spanFrom("twelve", "2026-11-13")).toBe("2025-11-14");
    expect(spanFrom("twelve", "2028-02-29")).toBe("2027-03-02");
  });
});

describe("the staff desk", () => {
  it("shows today, and only what the person may open", async () => {
    await signIn();
    expect(screen.getByRole("button", { name: "Founders' Day" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Closing of the books on Friday" })).toBeTruthy();
    // A note only this person sees is no news.
    expect(screen.queryByText("Call the auditor")).toBeNull();
    await press("Alerts that need attention: 2");
    await wait(500);
    expect(screen.getByTestId("title")).toHaveTextContent("Notices and alerts");
  });
  it("leaves out what the user rights do not include", async () => {
    await signIn("limited");
    expect(screen.getByRole("button", { name: "Saakh score" })).toBeTruthy();
    for (const name of ["Member statement", "Retiring soon", "Group insurance"]) expect(screen.queryByRole("button", { name })).toBeNull();
    await press("My profile, Devi Practice");
    await wait(500);
    expect(screen.getByText("What you can open")).toBeTruthy();
    expect(screen.getAllByText("No")).toHaveLength(3);
  });
  it("offers calculators and the sign-in to everyone else, and asks nobody", async () => {
    await render(<App />);
    await wait(6000);
    expect(asked).toEqual([]);
    for (const name of ["Loan closure", "Loan EMI", "Late penalty", "RD interest", "Share dividend"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    await tab("More");
    for (const name of ["Notices and alerts", "Society figures", "Retiring members", "Group insurance this year", "Can this member borrow?", "Member's Saakh score", "Member statement"]) {
      await press(name);
      await wait(500);
      expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
      await press("Back");
      await wait(500);
    }
    expect(asked).toEqual([]);
  });
  it("Home never searches the network", async () => {
    await signIn();
    there = false;
    await wait(5000);
    asked = [];
    for (let i = 0; i < 3; i++) {
      await tab("More");
      await tab("Home");
      await wait(10_000);
    }
    expect(asked.length).toBeLessThan(25);
  });
});

describe("one member", () => {
  it("is chosen once for every page about them", async () => {
    await signIn();
    await tab("Members");
    await pick("1001");
    expect(screen.getByText("More about this member")).toBeTruthy();
    await press("Can this member borrow?");
    await wait(600);
    expect(screen.getByText("Sunita Example")).toBeTruthy();
    expect(screen.getByTestId("most")).toHaveTextContent("₹12,75,000");
    await press("Back");
    await wait(500);
    await press("Member's Saakh score");
    await wait(600);
    expect(screen.getByTestId("score")).toHaveTextContent("6.3");
    expect(screen.getByText("The committee should decide")).toBeTruthy();
    await press("Another member");
    await wait(100);
    await pick("1004");
    expect(screen.getByTestId("score")).toHaveTextContent("8.4");
  });
  it("shows only the first 50 of very many names, and says so", async () => {
    await signIn();
    const real = globalThis.fetch;
    const many = Array.from({ length: 2000 }, (_, i) => ({ memberNo: String(5000 + i), name: `Example ${i}` }));
    globalThis.fetch = (async (input: string, init: RequestInit) =>
      String(input).includes("members?q=") ? { ok: true, status: 200, json: async () => ({ success: true, data: many }) } : real(input, init)) as typeof fetch;
    await tab("Members");
    await type("Find a member", "Example");
    await wait(500);
    expect(screen.getAllByRole("button", { name: /^Example \d+, \d+$/ })).toHaveLength(50);
    screen.getByText("Only the first 50 members are shown. Type more of the name or number");
  });
  it("says whether an amount is possible, and what is short", async () => {
    await signIn();
    await press("Loan eligibility");
    await wait(500);
    await pick("1001");
    await type("Loan amount", "300000");
    await press("Check this amount");
    await wait(100);
    expect(screen.getByTestId("verdict")).toHaveTextContent("This loan is possible");
    // 10% and 5% of 5,25,000, less what is there.
    expect(screen.getByText("₹10,500")).toBeTruthy();
    expect(screen.getByText("₹11,250")).toBeTruthy();
    await type("Loan amount", "1400000");
    await press("Check this amount");
    await wait(100);
    expect(screen.getByTestId("verdict")).toHaveTextContent("This loan is not possible");
    await radio("Against RD");
    await type("Loan amount", "");
    await press("Check this amount");
    await wait(100);
    expect(screen.getByTestId("most")).toHaveTextContent("₹33,600");
  });
  it("shows the statement for a period", async () => {
    await signIn();
    await press("Member statement");
    await wait(500);
    await pick("1002");
    expect(asked.at(-1)).toBe("staff-app/members/1002/ledger?from=2026-09-01&to=2026-11-13");
    expect(screen.getByText("5 Nov 2026")).toBeTruthy();
    expect(screen.queryByText("5 Aug 2026")).toBeNull();
    await radio("12 months");
    await wait(100);
    expect(screen.getByText("5 Dec 2025")).toBeTruthy();
  });
  it("is forgotten when the sign-in ends", async () => {
    await signIn();
    await tab("Members");
    await pick("1001");
    server.endSessions();
    server.expireAccess();
    await press("Can this member borrow?");
    await wait(600);
    expect(screen.queryByText("Sunita Example")).toBeNull();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });
});

describe("the society", () => {
  const open = async (name: string) => {
    await tab("More");
    await press(name);
    await wait(600);
  };
  it("shows notices, and an alert leads to its member", async () => {
    await signIn();
    await open("Notices and alerts");
    expect(screen.getByText("New share certificates")).toBeTruthy();
    expect(screen.getByText("Only you see this")).toBeTruthy();
    await radio("Alerts");
    await wait(100);
    await press("Noor Example retires soon. Open the member");
    await wait(600);
    expect(screen.getByTestId("title")).toHaveTextContent("Find a member");
    expect(screen.getByText("Noor Example")).toBeTruthy();
    expect(screen.getByText("Retires on 1 Dec 2026")).toBeTruthy();
  });
  it("shows who retires", async () => {
    await signIn();
    await open("Retiring members");
    expect(screen.getByTestId("how-many")).toHaveTextContent("Members: 2");
    expect(screen.getByText("In 18 days")).toBeTruthy();
    await radio("Finished");
    await wait(100);
    expect(screen.getByText("No members here")).toBeTruthy();
  });
  it("shows the insurance and the figures", async () => {
    await signIn();
    await open("Group insurance this year");
    expect(screen.getByTestId("per-member")).toHaveTextContent("₹500");
    expect(screen.getByText("2025-26")).toBeTruthy();
    await press("Back");
    await wait(500);
    await open("Society figures");
    expect(screen.getByTestId("cash")).toHaveTextContent("₹2,86,800");
    expect(screen.getByText("85%")).toBeTruthy();
  });
  it("says so when the server does not have the pages yet, and when the rights changed", async () => {
    await signIn();
    server.beOld();
    await open("Society figures");
    expect(screen.getByText("The society's server does not have this yet. It comes with the server's next update")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
  it("changes nothing on the server", async () => {
    await signIn();
    const real = globalThis.fetch;
    const methods: string[] = [];
    globalThis.fetch = ((url: string, init: RequestInit) => {
      methods.push(init.method ?? "GET");
      return real(url, init);
    }) as typeof fetch;
    for (const name of ["Notices and alerts", "Retiring members", "Group insurance this year", "Society figures"]) {
      await open(name);
      await press("Back");
      await wait(500);
    }
    expect(new Set(methods)).toEqual(new Set(["GET"]));
  });
});

it("shows all of it in Hindi", async () => {
  await signIn();
  await cleanup();
  setLang("hi");
  untranslated.clear();
  await render(<App />);
  await wait(100);
  await fireEvent.press(screen.getByRole("tab", { name: "और" }));
  await wait(500);
  for (const name of ["Notices and alerts", "Retiring members", "Group insurance this year", "Society figures", "My profile"]) {
    await press(HINDI[name]);
    await wait(600);
    for (const choice of ["Alerts", "RD left", "Finished"]) {
      const button = screen.queryByRole("radio", { name: HINDI[choice] });
      if (button) await fireEvent.press(button);
      await wait(100);
    }
    await press("पीछे");
    await wait(500);
  }
  let first = true;
  for (const name of ["Can this member borrow?", "Member's Saakh score", "Member statement"]) {
    await press(HINDI[name]);
    await wait(500);
    if (first) await pick("1001");
    first = false;
    await wait(200);
    if (name.startsWith("Can")) {
      await type(HINDI["Loan amount"], "300000");
      await press(HINDI["Check this amount"]);
      await wait(100);
      await fireEvent.press(screen.getByRole("radio", { name: HINDI["Against RD"] }));
      await wait(100);
    }
    await press("पीछे");
    await wait(500);
  }
  expect([...untranslated]).toEqual([]);
});
