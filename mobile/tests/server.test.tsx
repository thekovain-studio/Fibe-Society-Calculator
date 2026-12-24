import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import * as Network from "expo-network";
import * as SecureStore from "expo-secure-store";
import { readFileSync } from "node:fs";
import { AppState } from "react-native";
import { VERSION } from "../src/about";
import App from "../src/App";
import { usualRules } from "../src/calc/rules";
import { compare, evaluate } from "../src/closing";
import { amountSteps, splitAmount } from "../src/explain";
import { HINDI } from "../src/hindi";
import { setLang, untranslated } from "../src/i18n";
import { changedByHand, emptyForm, eraseServerLoans, freshen, readDraft, serverClosing, writeDraft } from "../src/loanForm";
import { hasPin, setPin } from "../src/lock";
import { fillLoan, memberFrom, rulesFrom } from "../src/server/data";
import { ask, linksFor, Refusal } from "../src/server/link";
import { problemText } from "../src/server/problems";
import { isOfficeAddress, neighbours, search } from "../src/server/search";
import { pickPicture } from "../src/share";
import { pictureType } from "../src/server/reports";
import { eraseFromServer } from "../src/server/useServer";
import { read, readServer, readSession, reopen } from "../src/server/session";
import { statementSections, statementText } from "../src/statement";
import { setFeel } from "../src/ui/feel";
import { practice } from "../tools/practice";

const HOME = "http://192.168.1.10:3901";
let server = practice();
let at: string[] = [HOME];
let requests: Array<{ url: string; headers: Record<string, string>; body: string }> = [];

/** The phone's own FormData keeps its parts in a list. */
const formOf = (form: FormData) => Object.fromEntries((form as unknown as { _parts?: Array<[string, unknown]> })._parts ?? [...(form as unknown as Iterable<[string, unknown]>)]);
const secure = jest.mocked(SecureStore);
const press = async (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const type = async (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  await fireEvent(input, "focus");
  await fireEvent.changeText(input, value);
  await fireEvent(input, "blur");
};
const digits = async (pin: string) => {
  for (const d of pin) await press(d);
};
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const start = async () => {
  await cleanup();
  reopen();
  await render(<App />);
  await wait(10);
};
/** As if the time the app stays unlocked has passed. */
const lockAgain = () => SecureStore.deleteItemAsync("fibe-opened");
const phoneIsReady = async () => {
  await press("Society server");
  await wait(3000);
  await press("Connect");
  await type("One-time code", "prac-tice");
  await press("Approve");
  await wait(50);
};
const signIn = async (user = "staff", password = "practice") => {
  await type("User ID", user);
  await type("Password", password);
  await press("Sign in");
  await wait(50);
};
const allTheWay = async () => {
  await start();
  await phoneIsReady();
  await signIn();
  await digits("4826");
  await digits("4826");
  await wait(50);
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 13, 10), doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  localStorage.setItem("fibe-tour", "seen");
  localStorage.setItem("fibe-news", "999");
  for (const key of ["fibe-lock", "fibe-server", "fibe-phone", "fibe-session", "fibe-finger", "fibe-finger-key", "fibe-opened"]) await SecureStore.deleteItemAsync(key);
  setLang("en");
  setFeel(false);
  jest.clearAllMocks();
  secure.canUseBiometricAuthentication.mockReturnValue(false);
  server = practice();
  at = [HOME];
  requests = [];
  reopen();
  globalThis.fetch = jest.fn(async (input: unknown, init: RequestInit = {}) => {
    const url = new URL(String(input));
    if (!at.includes(url.origin)) throw new TypeError("Network request failed");
    const headers = init.headers as Record<string, string>;
    requests.push({ url: String(input), headers, body: init.body instanceof FormData ? "form" : String(init.body ?? "") });
    const small = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    const { status, body } = server.answer(init.method ?? "GET", url.pathname + url.search, small, init.body instanceof FormData ? formOf(init.body) : JSON.parse(String(init.body ?? "{}")));
    return { ok: status < 300, status, json: async () => body } as Response;
  }) as typeof fetch;
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe("finding the server", () => {
  it("asks the whole office network, and only that", async () => {
    expect(neighbours("192.168.1.23")).toHaveLength(253);
    const steps: number[] = [];
    const result = await search({ onStep: (x) => steps.push(x) });
    expect(result.found.map((x) => [x.id, x.base])).toEqual([["practice-server", HOME]]);
    expect(steps.at(-1)).toBe(1);
    const hosts = jest.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)).hostname);
    expect(new Set(hosts).size).toBe(253);
    expect(hosts.every((x) => x.startsWith("192.168.1."))).toBe(true);
  });

  it("does not search on mobile data or a public address", async () => {
    jest.mocked(Network.getNetworkStateAsync).mockResolvedValueOnce({ type: "CELLULAR" } as never);
    expect(await search()).toEqual({ wifi: false, found: [] });
    jest.mocked(Network.getIpAddressAsync).mockResolvedValueOnce("49.36.10.4");
    expect(await search()).toEqual({ wifi: false, found: [] });
    expect(fetch).not.toHaveBeenCalled();
    expect(["10.0.0.4", "172.16.0.1", "192.168.0.9"].every(isOfficeAddress)).toBe(true);
    expect(["8.8.8.8", "172.32.0.1", "192.168.1", "192.168.1.999", "evil.com"].some(isOfficeAddress)).toBe(false);
  });

  it("only a developer's copy may use an unprotected server", () => {
    expect(linksFor(false)).toEqual([{ scheme: "https", port: 3443 }]);
  });

  it("does not connect with an app that is too old", async () => {
    globalThis.fetch = (async (input: string) => {
      if (!String(input).startsWith(HOME)) throw new TypeError("Network request failed");
      return { ok: true, status: 200, json: async () => ({ success: true, data: { serverId: "abc", societyName: null, oldestAppVersion: "1.10.0" } }) };
    }) as never;
    await start();
    await press("Society server");
    await wait(3000);
    expect(screen.getByText("abc")).toBeTruthy();
    expect(screen.getByText("This app is too old for the server. Update the app first")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Connect" })).toBeNull();
  });

  it("connects to none when two answer", async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const answer = await real(String(input).replace("192.168.1.77", "192.168.1.10"), init);
      return String(input).includes("192.168.1.77")
        ? { ...answer, json: async () => ({ success: true, data: { serverId: "another", societyName: "Another" } }) }
        : answer;
    }) as typeof fetch;
    await start();
    await press("Society server");
    await wait(3000);
    expect(screen.getByText("More than one server found")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Connect" })).toBeNull();
    expect(readServer()).toBeNull();
  });

  it("offers to type the address when nothing is found, and refuses one outside the office", async () => {
    at = [];
    await start();
    await press("Society server");
    expect(screen.getByText("Searching for the server")).toBeTruthy();
    await wait(3000);
    expect(screen.getByText("No server found")).toBeTruthy();
    await press("Type the address instead");
    await type("Address", "8.8.8.8");
    await press("Try this address");
    expect(screen.getByText("Type an office address, such as 192.168.1.10")).toBeTruthy();
    at = [HOME];
    await type("Address", "192.168.1.10");
    await press("Try this address");
    await wait(3000);
    expect(screen.getByText("Practice Society")).toBeTruthy();
  });
});

describe("signing in", () => {
  it("goes from the search to a filled loan, with the desktop's own closing amount", async () => {
    await allTheWay();
    expect(screen.getByText("Signed in as Asha Practice")).toBeTruthy();
    expect(hasPin()).toBe(true);
    await press("Find a member");
    await type("Find a member", "sun");
    await wait(500);
    await press("Sunita Example, 1001");
    await wait(50);
    expect(screen.getByText("Regular · R-501")).toBeTruthy();
    expect(screen.getByText(/^As on the desktop, for/)).toBeTruthy();
    await press("Open this loan");
    await wait(1000);
    const form = JSON.parse(localStorage.getItem("fibe-loan")!).form;
    expect(form).toMatchObject({ memberNo: "1001", loanNo: "R-501", loanAmt: 300000, outstandingPrincipal: 225000, unpaidMonths: ["2026-08", "2026-09"], paidOverrides: { "2026-09": 1500 } });
    const { fromServer, ...typed } = form;
    expect(evaluate(form).calc.finalClosureAmount).toBe(250790);
    expect(evaluate(typed).calc.finalClosureAmount).not.toBe(250790);
    expect(fromServer.at).toBeTruthy();
    expect(screen.getByTestId("answer")).toHaveTextContent("₹2,50,790");
    expect(screen.getByText(/^Closing amount as on the desktop/)).toBeTruthy();
    // What this phone cannot explain is not shown.
    expect(screen.queryByText("What if you close later?")).toBeNull();
    expect(screen.getByText(/^From the society's server/)).toBeTruthy();
  });

  it("never stores the password, and sends it to the server only", async () => {
    await allTheWay();
    const stored = secure.setItemAsync.mock.calls.flat().join() + JSON.stringify(["fibe-server", "fibe-phone", "fibe-session", "fibe-lock"].map((x) => SecureStore.getItem(x)));
    expect(stored).not.toMatch(/"practice"/);
    expect(JSON.parse(SecureStore.getItem("fibe-session")!)).toEqual({ username: "staff", name: "Asha Practice", role: "accountant", email: "staff@example.com", can: ["eligibility", "saakh", "ledger", "retiring", "insurance", "figures"], refresh: expect.any(String), access: expect.any(String), accessUntil: expect.any(Number), signedInAt: expect.any(Number), usedAt: expect.any(Number) });
    expect(requests.filter((x) => x.body.includes('"password"'))).toHaveLength(1);
    expect(requests.every((x) => !x.url.includes("password"))).toBe(true);
    // After the approval every page is asked with this phone's secret.
    expect(requests.filter((x) => !/hello|pair/.test(x.url)).every((x) => x.headers["X-Staff-Phone"])).toBe(true);
  });

  it("asks the authenticator code when the person has one", async () => {
    await start();
    await phoneIsReady();
    await signIn("twostep");
    await type("Authenticator code", "000000");
    await press("Continue");
    await wait(50);
    expect(screen.getByText("Wrong code")).toBeTruthy();
    await type("Authenticator code", "123 456");
    await press("Continue");
    await wait(50);
    expect(readSession()?.name).toBe("Ravi Practice");
  });

  it("says plainly why it did not work", async () => {
    await start();
    await phoneIsReady();
    for (const [user, password, words] of [
      ["staff", "wrong-one", "Wrong user ID or password"],
      ["off", "practice", "This user ID is switched off. Ask an administrator"],
      ["noright", "practice", "Your user ID may not use this app yet. Ask an administrator to allow it"],
      ["newstep", "practice", "Set up the authenticator app on the desktop first, then sign in here"],
    ]) {
      await signIn(user, password);
      expect(screen.getByText(words)).toBeTruthy();
    }
    for (let i = 0; i < 5; i++) await signIn("staff", "wrong-one");
    expect(screen.getByText("Too many tries. Wait 15 minutes and try again")).toBeTruthy();
    at = [];
    await signIn();
    expect(screen.getByText("The server does not answer. Check that this phone is on the office Wi-Fi")).toBeTruthy();
    expect(readSession()).toBeNull();
  });

  it("a wrong phone code is refused", async () => {
    await start();
    await press("Society server");
    await wait(3000);
    await press("Connect");
    await type("One-time code", "WRONG123");
    await press("Approve");
    await wait(50);
    expect(screen.getByText("This code is wrong or no longer valid. Ask for a new one")).toBeTruthy();
  });

  it("renews the session once when several pages ask at the same time", async () => {
    await allTheWay();
    server.expireAccess();
    requests = [];
    await act(async () => void (await Promise.all([read("staff-app/rules"), read("staff-app/members?q=10"), read("staff-app/members/1002")])));
    expect(requests.filter((x) => x.url.endsWith("auth/refresh"))).toHaveLength(1);
    expect(server.openSessions()).toBe(1);
  });

  it("stays signed in when the app is opened again, also after the server moved", async () => {
    await allTheWay();
    at = ["http://192.168.1.99:3901"];
    requests = [];
    // No PIN on the same day, no password, and no renewal while the last one still counts.
    await start();
    await wait(3000);
    expect(readServer()?.base).toBe("http://192.168.1.99:3901");
    expect(requests.some((x) => x.url.endsWith("staff-app/rules"))).toBe(true);
    expect(requests.some((x) => /auth\//.test(x.url))).toBe(false);
    await press("Find a member");
    await type("Find a member", "1002");
    await wait(500);
    expect(screen.getByRole("button", { name: "Imran Example, 1002" })).toBeTruthy();
    expect(readServer()?.base).toBe("http://192.168.1.99:3901");
  });

  it("connects again by itself the next day, with only the PIN", async () => {
    const listen = jest.spyOn(AppState, "addEventListener");
    await allTheWay();
    const change = listen.mock.calls.filter(([name]) => name === "change").map(([, f]) => f);
    const goTo = (state: "background" | "active") => act(async () => change.forEach((f) => f(state)));
    await goTo("background");
    jest.setSystemTime(Date.now() + 25 * 3_600_000);
    requests = [];
    await goTo("active");
    await wait(100);
    expect(screen.getByText("Enter your PIN")).toBeTruthy();
    await digits("4826");
    await wait(100);
    expect(readSession()).not.toBeNull();
    expect(requests.some((x) => x.url.endsWith("auth/refresh"))).toBe(true);
    expect(requests.some((x) => x.url.endsWith("auth/login"))).toBe(false);
    await press("Find a member");
    await type("Find a member", "1002");
    await wait(500);
    expect(screen.getByRole("button", { name: "Imran Example, 1002" })).toBeTruthy();
  });

  it("does not search anyone's home network by itself", async () => {
    await allTheWay();
    at = [];
    jest.mocked(Network.getIpAddressAsync).mockResolvedValueOnce("192.168.0.7");
    jest.mocked(fetch).mockClear();
    await start();
    await wait(6000);
    expect(jest.mocked(fetch).mock.calls.map(([url]) => String(url))).toEqual([HOME + "/api/v1/staff-app/hello"]);
    expect(readSession()).not.toBeNull();
  });

  it("asks for the PIN as often as the society's server says", async () => {
    server.lockAfter(0);
    await allTheWay();
    expect(screen.getByText("Every time the app opens")).toBeTruthy();
    await start();
    expect(screen.getByText("Enter your PIN")).toBeTruthy();
    server.lockAfter(180);
    await digits("4826");
    await wait(100);
    expect(readServer()?.lockMinutes).toBe(180);
    await start();
    expect(screen.queryByText("Enter your PIN")).toBeNull();
    // Something that is not a sensible time is left out, and a day is used.
    server.lockAfter(-5);
    await start();
    expect(readServer()?.lockMinutes).toBeUndefined();
  });

  it("never signs in to a different server at the old address", async () => {
    await allTheWay();
    const real = globalThis.fetch;
    globalThis.fetch = (async (input: string, init: RequestInit) =>
      String(input).endsWith("hello")
        ? { ok: true, status: 200, json: async () => ({ success: true, data: { serverId: "stranger", societyName: "Stranger" } }) }
        : real(input, init)) as typeof fetch;
    reopen();
    requests = [];
    await act(async () => void (await expect(read("staff-app/rules")).rejects.toMatchObject({ status: 0 })));
    expect(requests).toEqual([]);
  });

  it("asks for the password again after 7 days without use and after 30 days", async () => {
    await allTheWay();
    jest.setSystemTime(Date.now() + 6 * 86_400_000);
    expect(readSession()).not.toBeNull();
    jest.setSystemTime(Date.now() + 2 * 86_400_000);
    expect(readSession()).toBeNull();
    const kept = JSON.parse(SecureStore.getItem("fibe-session")!);
    SecureStore.setItem("fibe-session", JSON.stringify({ ...kept, usedAt: Date.now(), signedInAt: Date.now() - 31 * 86_400_000 }));
    expect(readSession()).toBeNull();
  });
});

describe("trying changes on the Loan screen", () => {
  const tab = async (name: string) => {
    await fireEvent.press(screen.getByRole("tab", { name }));
    await wait(500);
  };
  const find = async (no: string) => {
    await type("Find a member", no);
    await wait(500);
    await press(new RegExp(no + "$"));
    await wait(500);
  };
  const form = () => JSON.parse(localStorage.getItem("fibe-loan")!).form;

  it("fills in a member's only loan, takes the penalty off, and goes back", async () => {
    await allTheWay();
    await press("Back");
    await tab("Loan");
    await tab("Details");
    await find("1001");
    expect(form().loanNo).toBe("R-501");
    expect(screen.getByTestId("title")).toHaveTextContent("Loan details");
    expect(screen.getByTestId("live")).toHaveTextContent(/2,50,790/);
    await fireEvent.press(screen.getByRole("radio", { name: "Remove" }));
    await wait(500);
    expect(screen.getByTestId("changed")).toHaveTextContent("₹2,50,490");
    // Beside the comparison and in the bar that is always in view.
    expect(screen.getAllByText("₹300.00 less")).toHaveLength(2);
    expect(screen.getByTestId("subtitle")).toHaveTextContent("Sunita Example, R-501");
    expect(screen.getByText(/^The desktop gives ₹2,50,790.00 for/)).toBeTruthy();
    await press("Go back to the server's figures");
    await wait(500);
    expect(screen.queryByTestId("changed")).toBeNull();
    expect(evaluate(form()).calc.finalClosureAmount).toBe(250790);
  });

  it("goes from one loan of a member to the other", async () => {
    await allTheWay();
    await press("Back");
    await tab("Loan");
    await tab("Details");
    await find("1002");
    await press("Against RD · E-77");
    expect(form().loanNo).toBe("E-77");
    await press("Regular · R-502");
    expect(form().loanNo).toBe("R-502");
    await press("Another member");
    expect(screen.getByLabelText("Find a member")).toBeTruthy();
  });

  it("leads to the sign-in when nobody is signed in", async () => {
    await start();
    await tab("Loan");
    await tab("Details");
    await press("Find a member");
    await wait(100);
    expect(screen.getByTestId("title")).toHaveTextContent("Society server");
  });
});

describe("what stays on the phone", () => {
  const saved = (id: string, server: boolean) => ({
    id,
    name: id,
    savedOn: "2026-11-13",
    form: { ...emptyForm(), loanAmt: 1000, monthlyPrincipal: 100, outstandingPrincipal: 500, ...(server && { fromServer: { at: "2026-11-13T04:30:00.000Z", figures: { loanAmt: 1000 } } }) },
  });
  const mixed = () => localStorage.setItem("fibe-loans", JSON.stringify([saved("typed", false), saved("server", true)]));
  const list = () => JSON.parse(localStorage.getItem("fibe-loans") ?? "[]").map((x: { id: string }) => x.id);

  it("signing out removes what came from the server and keeps what was typed", async () => {
    mixed();
    await allTheWay();
    await press("Sign out");
    expect(screen.getByText(/Loans filled from the server are removed from this phone: 1/)).toBeTruthy();
    await press("Yes, sign out");
    await wait(50);
    expect(readSession()).toBeNull();
    expect(server.openSessions()).toBe(0);
    expect(list()).toEqual(["typed"]);
    // The phone stays approved.
    expect(screen.getByLabelText("User ID")).toBeTruthy();
  });

  it("a blocked phone loses the sign-in and the server's loans", async () => {
    mixed();
    await allTheWay();
    server.blockPhones();
    await press("Find a member");
    await type("Find a member", "sun");
    await wait(500);
    expect(screen.getByText("This phone is not approved any more. Ask an administrator for a new code")).toBeTruthy();
    expect(SecureStore.getItem("fibe-phone")).toBeNull();
    expect(list()).toEqual(["typed"]);
  });

  it("a session ended by the society asks to sign in again", async () => {
    await allTheWay();
    server.endSessions();
    await press("Find a member");
    await type("Find a member", "sun");
    await wait(500);
    expect(screen.getByText("Your sign-in has ended. Sign in again")).toBeTruthy();
  });

  it("losing the network never signs anyone out", async () => {
    mixed();
    await allTheWay();
    at = [];
    await press("Find a member");
    await type("Find a member", "sun");
    await wait(3000);
    expect(screen.getByText("The server does not answer. Check that this phone is on the office Wi-Fi")).toBeTruthy();
    expect(readSession()).not.toBeNull();
    expect(list()).toHaveLength(2);
  });

  it("the PIN cannot be turned off while signed in", async () => {
    await allTheWay();
    await press("Back");
    await press("Settings");
    expect(screen.getByText("The PIN stays on while you are signed in to the server")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn off the PIN" })).toBeNull();
  });
});

describe("fingerprint", () => {
  const ready = async () => {
    await setPin("4826");
    SecureStore.setItem("fibe-finger", "on");
    SecureStore.setItem("fibe-finger-key", "open");
    secure.canUseBiometricAuthentication.mockReturnValue(true);
  };
  it("is offered after the sign-in, and then opens the app", async () => {
    secure.canUseBiometricAuthentication.mockReturnValue(true);
    await allTheWay();
    await fireEvent.press(screen.getByRole("radio", { name: "On" }));
    await wait(50);
    expect(secure.setItemAsync).toHaveBeenCalledWith("fibe-finger-key", "open", expect.objectContaining({ requireAuthentication: true }));
    await press("Done");
    await lockAgain();
    await start();
    expect(secure.getItemAsync).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Use fingerprint" })).toBeNull();
    expect(screen.getByRole("button", { name: "Find a member" })).toBeTruthy();
  });
  it("a cancelled finger leaves the app locked, and the PIN still opens it", async () => {
    await ready();
    await lockAgain();
    secure.getItemAsync.mockRejectedValueOnce(new Error("cancelled"));
    await start();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByRole("button", { name: "Use fingerprint" })).toBeTruthy();
    await digits("4826");
    await wait(50);
    expect(screen.getByRole("tab", { name: "Home" })).toBeTruthy();
  });
  it("changed fingerprints turn it off and end the sign-in", async () => {
    await allTheWay();
    await ready();
    await lockAgain();
    secure.getItemAsync.mockResolvedValueOnce(null);
    await start();
    expect(screen.getByText(/^The fingerprints on this phone have changed/)).toBeTruthy();
    expect(SecureStore.getItem("fibe-finger")).toBeNull();
    expect(readSession()).toBeNull();
  });
  it("forgetting the PIN also forgets the server", async () => {
    await allTheWay();
    await lockAgain();
    await start();
    await press("Forgot the PIN?");
    await press("Erase all loans");
    await wait(50);
    expect([readServer(), readSession(), SecureStore.getItem("fibe-phone")]).toEqual([null, null, null]);
  });
});

describe("the server's data", () => {
  const rules = {
    loanTypes: Object.fromEntries(["RLN", "ALN", "ELN"].map((x) => [x, { rate: 11, maxAmount: 100, maxInstallments: 12, graceDays: 10, smPct: 2, smDiv: 1, penalRate: 2 }])),
    slot: { startDay: 16, endDay: 5 },
    roundingMode: "FLOOR",
    penaltyEnabled: true,
    eligibility: { maxLimit: 1, rdPct: 10, sharePct: 5, shortfallMode: "BLOCK" },
    rd: { rate: "8.00", minBalanceAfterWithdrawal: 1000 },
    loanAgainstRd: { pct: 80, ceiling: 5 },
  };
  it("takes the rates over, and charges no penalty when the society has it switched off", () => {
    const mine = { ...usualRules(), savingsRate: 3.25 };
    expect(rulesFrom(rules, mine)).toMatchObject({ rounding: "FLOOR", rd: { rate: 8 }, savingsRate: 3.25, loans: { RLN: { lateFee: 2, penaltyRate: 2 } } });
    expect(rulesFrom({ ...rules, penaltyEnabled: false }, mine).loans.RLN).toMatchObject({ lateFee: 0, penaltyRate: 0 });
  });
  it("refuses rates with a missing figure instead of using zero", () => {
    expect(() => rulesFrom({ ...rules, rd: {} }, usualRules())).toThrow(Refusal);
    expect(() => rulesFrom({ ...rules, roundingMode: "SOMETHING" }, usualRules())).toThrow(Refusal);
    expect(() => rulesFrom(null, usualRules())).toThrow(Refusal);
  });
  const loan = { type: "ELN", caseNo: "E-1", amount: 40000, monthlyPrincipal: 2000, principalOwed: 18000, rate: 9, slot: 1, unpaidMonths: [], rdHeld: 22500 };
  it("sets aside a loan it cannot fully read", () => {
    const bad = [{ ...loan, caseNo: "a", principalOwed: null }, { ...loan, caseNo: "b", unpaidMonths: undefined }, { ...loan, caseNo: "c", unpaidMonths: [{ month: "Aug" }] }, { ...loan, caseNo: "d", slot: 3 }];
    const member = memberFrom({ memberNo: 7, name: "A", loans: [loan, ...bad] });
    expect(member.loans.map((x) => x.caseNo)).toEqual(["E-1"]);
    expect(member.unclear.map((x) => x.caseNo)).toEqual(["a", "b", "c", "d"]);
  });

  describe("the desktop's closing amount", () => {
    const given = { ...loan, principalOwed: 30000, unpaidMonths: [{ month: "2026-09", paid: 500 }], monthlyInterest: 170, monthsLeft: 14, closingAmount: 31234, interestDue: 170, penaltyDue: 44 };
    const answer = { memberNo: 7, name: "A", asOf: "2026-11-12", loans: [given], rd: { balance: 60000, locked: 30000 }, shares: { balance: 5000 } };
    const filled = (change = {}, all = {}) => {
      const member = memberFrom({ ...answer, ...all, loans: [{ ...given, ...change }] });
      return fillLoan(emptyForm(), member, member.loans[0]);
    };

    it("is the answer, and every part adds up to it", () => {
      const form = filled();
      const result = evaluate(form);
      expect(form.asOfDate).toBe("2026-11-12");
      expect(result).toMatchObject({ source: "server", ready: true, calc: { finalClosureAmount: 31234, nrInterest: 170, totalPenalty: 44, apInterest: 1020, monthlyInterestDiff: 72.86, futureCount: 14, paidCount: 5, constantEMI: 2170 } });
      expect(splitAmount(result.calc).reduce((sum, x) => sum + x.value, 0)).toBe(31234);
      expect(amountSteps(result).find((x) => x.id === "close")?.value).toBe(31234);
      expect(amountSteps(result).some((x) => x.id === "rounding")).toBe(false);
      // 60000 less 7500 for other loans less 1000 is more than enough.
      expect(result.adjustment).toEqual({ fromRd: 31234, fromShare: 0, payable: 0 });
      expect(statementText(form, result)).toContain("FINAL CLOSURE AMOUNT: ₹31,234.00");
      expect(statementText(form, result)).toContain("from the society's server");
      const unpaid = statementSections(form, result).find((x) => x.title === "Unpaid months")!.rows;
      expect(unpaid.map((x) => x.value)).toEqual(["₹1,500.00", "₹170.00", "₹44.00", "₹1,714.00"]);
    });
    it("gives way to this phone's own working when the loan is changed, and can come back", () => {
      const form = filled();
      expect(serverClosing({ ...form, memberName: "B", rdBalance: 1 })).toBeTruthy();
      for (const change of [{ outstandingPrincipal: 29000 }, { asOfDate: "2026-11-13" }, { unpaidMonths: [] }, { annualRate: 10 }, { slot: 2 as const }])
        expect(evaluate({ ...form, ...change }).source).toBe("phone");
      expect(evaluate({ ...form, annualRate: 10, ...form.fromServer!.figures }).source).toBe("server");
    });
    it("takes deductions off, and never more than there is", () => {
      expect(evaluate({ ...filled(), principalAdjustment: 1000, interestAdjustment: 34 }).calc.finalClosureAmount).toBe(30200);
      expect(evaluate({ ...filled(), principalAdjustment: 1e9, interestAdjustment: 1e9 }).calc.finalClosureAmount).toBe(0);
    });
    it("takes only the penalty off, also from a loan without a slot", () => {
      for (const form of [filled(), filled({ slot: null })]) {
        const result = evaluate({ ...form, noPenalty: true });
        expect(result).toMatchObject({ source: "server", ready: true, penaltyRemoved: 44, calc: { finalClosureAmount: 31190, totalPenalty: 0, nrInterest: 170, apInterest: 1020 } });
        expect(splitAmount(result.calc).reduce((sum, x) => sum + x.value, 0)).toBe(31190);
        expect(amountSteps(result).some((x) => x.id === "rounding")).toBe(false);
        expect(statementText(form, result)).toContain("Penalty not charged: ₹44.00");
        expect(compare({ ...form, noPenalty: true })).toMatchObject({ before: 31234, now: 31190, desktop: null });
      }
    });
    it("compares a change like with like, and names the desktop's amount beside it", () => {
      const form = filled();
      expect(compare(form)).toBeNull();
      const later = { ...form, asOfDate: "2026-12-20" };
      const own = evaluate({ ...form, fromServer: undefined }).calc.finalClosureAmount;
      expect(compare(later)).toMatchObject({ before: own, now: evaluate(later).calc.finalClosureAmount, desktop: { amount: 31234 } });
      expect(compare({ ...later, ...compare(later)!.back })).toBeNull();
    });
    it("shows the full working when this phone gets the same", () => {
      const form = filled({ unpaidMonths: [], monthsLeft: 0, closingAmount: 0, interestDue: 0, penaltyDue: 0 });
      const own = evaluate({ ...form, fromServer: undefined }).calc;
      const same = filled({ unpaidMonths: [], monthsLeft: own.futureCount, monthlyInterest: own.monthlyInterest, closingAmount: own.finalClosureAmount, interestDue: 0, penaltyDue: 0 });
      expect(evaluate(same)).toMatchObject({ source: "same", calc: own });
    });
    it("opens a loan that follows neither slot, but does not guess after a change", () => {
      const form = filled({ slot: null });
      expect(evaluate(form)).toMatchObject({ source: "server", ready: true });
      expect(evaluate({ ...form, slot: 1 }).source).toBe(form.slot === 1 ? "server" : "phone");
      expect(evaluate({ ...form, annualRate: 10 })).toMatchObject({ ready: false, problems: [expect.stringMatching(/^This phone cannot/)] });
      // Without the desktop's amount there is nothing to show.
      expect(memberFrom({ ...answer, loans: [{ ...given, slot: null, closingAmount: null }] }).loans).toEqual([]);
      expect(memberFrom({ ...answer, asOf: null, loans: [{ ...given, slot: null }] }).loans).toEqual([]);
    });
    it("never uses zero for RD or shares that are not known", () => {
      for (const all of [{ rd: { balance: 60000, locked: null } }, { rd: { balance: null, locked: 0 } }, { shares: { balance: null } }])
        expect(evaluate(filled({}, all)).hasBalances).toBe(false);
      expect(evaluate(filled({ rdHeld: null })).hasBalances).toBe(false);
    });
    it("keeps its date the next day, and survives being stored", () => {
      const form = filled();
      expect(freshen(form, "2026-11-12").asOfDate).toBe("2026-11-12");
      writeDraft({ id: null, form });
      expect(evaluate(readDraft()!.form).source).toBe("server");
      eraseServerLoans();
      expect(readDraft()).toBeNull();
    });
  });

  it("says when the phone belongs to someone else or is not in the office", () => {
    expect(problemText(new Refusal(401, "PHONE_OTHER_USER"), "signIn")).toMatch(/^This phone is approved for another user ID/);
    expect(problemText(new Refusal(403, "OFFICE_ONLY"), "read")).toMatch(/office Wi-Fi/);
  });
  it("closing a loan frees only its own part of the locked RD, and notices changes by hand", () => {
    const member = memberFrom({ memberNo: 7, name: "A", loans: [loan], rd: { balance: 60000, locked: 30000 }, shares: { balance: 5 } });
    const form = fillLoan(emptyForm(), member, member.loans[0]);
    expect(form.rdLocked).toBe(7500);
    expect(changedByHand(form)).toEqual([]);
    expect(changedByHand({ ...form, rdBalance: 1 })).toEqual(["rdBalance"]);
  });
  it("an answer that is not from the main system is not believed", async () => {
    globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ hello: 1 }) })) as never;
    await expect(ask(HOME, "x")).rejects.toMatchObject({ code: "NOT_UNDERSTOOD" });
  });
});

it("every message of the server part has a Hindi text", async () => {
  const texts = ["src/server/problems.ts", "src/server/useServer.ts"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/"([A-Z][^"\n]*\s[^"\n]*)"/g)].map((x) => x[1]));
  expect(texts.length).toBeGreaterThan(15);
  expect(texts.filter((x) => !(x in HINDI))).toEqual([]);
  expect(texts).toContain(problemText(new Refusal(0), "read"));
});

it("shows everything in Hindi", async () => {
  setLang("hi");
  untranslated.clear();
  const say = (x: string) => HINDI[x] ?? x;
  await start();
  await press(say("Society server"));
  await wait(3000);
  await press(say("Connect"));
  await type(say("One-time code"), "PRACTICE");
  await press(say("Approve"));
  await wait(50);
  await signIn2(say);
  await digits("4826");
  await digits("4826");
  await wait(50);
  await press(say("Find a member"));
  for (const no of ["1003", "1005", "1001"]) {
    if (no !== "1003") await press(say("Another member"));
    await type(say("Find a member"), no);
    await wait(500);
    await press(new RegExp(no));
    await wait(50);
  }
  await press(say("Open this loan"));
  await wait(100);
  // The working, the months and the statement in the desktop's words too.
  await press(say("See the working"));
  await wait(100);
  expect(screen.getByText(say("The desktop worked this amount out. Its month by month working is in Loan Early Closure on the desktop"))).toBeTruthy();
  for (const tab of ["Unpaid", "Statement", "Details"]) {
    await fireEvent.press(screen.getByRole("tab", { name: say(tab) }));
    await wait(100);
  }
  await type(say("Interest rate"), "10");
  await press(say("Go back to the server's figures"));
  await wait(50);
  expect(evaluate(JSON.parse(localStorage.getItem("fibe-loan")!).form).source).toBe("server");
  expect([...untranslated]).toEqual([]);
});
const signIn2 = async (say: (x: string) => string) => {
  await type(say("User ID"), "staff");
  await type(say("Password"), "practice");
  await press(say("Sign in"));
  await wait(50);
};

describe("the person who is signed in", () => {
  it("is named on Home, with a profile behind it", async () => {
    await allTheWay();
    await press("Back");
    expect(screen.getByTestId("hello")).toHaveTextContent("Asha Practice");
    await press("My profile, Asha Practice");
    expect(screen.getByTestId("me")).toHaveTextContent("Asha Practice");
    expect(screen.getByText("Accountant · Practice Society")).toBeTruthy();
    expect(screen.getByText("staff@example.com")).toBeTruthy();
    expect(screen.getByText("13 Dec 2026")).toBeTruthy();
  });
  it("nobody is named before a sign-in", async () => {
    await start();
    expect(screen.queryByTestId("hello")).toBeNull();
    expect(screen.queryByRole("button", { name: "Society calendar" })).toBeNull();
  });
  it("a sign-in kept from an older app gets its role with the next renewal", async () => {
    await allTheWay();
    const { role: _, email: __, ...old } = readSession()!;
    await SecureStore.setItemAsync("fibe-session", JSON.stringify({ ...old, accessUntil: 0 }));
    expect(readSession()!.role).toBeUndefined();
    await read("staff-app/rules");
    expect(readSession()).toMatchObject({ name: "Asha Practice", role: "accountant", email: "staff@example.com" });
  });
});

describe("the society's calendar", () => {
  const openCalendar = async () => {
    await allTheWay();
    await press("Back");
    await press("Calendar");
    await wait(20);
  };
  it("marks the days, and shows one day, what is coming and the holidays", async () => {
    await openCalendar();
    expect(screen.getByTestId("period")).toHaveTextContent("Nov 2026");
    expect(screen.getByRole("button", { name: "13 Nov 2026, Founders' Day" })).toBeTruthy();
    await press("14 Nov 2026, Annual general meeting");
    expect(screen.queryByText("Founders' Day")).toBeNull();
    expect(screen.getByText("Tomorrow")).toBeTruthy();
    await press(/^Annual general meeting/);
    expect(screen.getByText("For staff only: Bring the printed accounts")).toBeTruthy();
    await press("Whole month");
    expect(screen.getByText("In 9 days")).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Coming up" }));
    await wait(20);
    expect(screen.getByText("Spring holiday")).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Holidays" }));
    await wait(20);
    expect(screen.queryByText("Spring holiday")).toBeNull();
    await press("Next year");
    await wait(20);
    expect(screen.getByText("Spring holiday")).toBeTruthy();
  });
  it("still opens away from the office, says from when it is, and goes with the sign-out", async () => {
    await openCalendar();
    at = [];
    await press("Back");
    await press("Calendar");
    await wait(30_000);
    expect(screen.getByText("Founders' Day")).toBeTruthy();
    expect(screen.getByText("Shown as it was on 13 Nov 2026")).toBeTruthy();
    await press("Next month");
    await wait(30_000);
    expect(screen.queryByText("Founders' Day")).toBeNull();
    expect(localStorage.getItem("fibe-calendar")).toContain("Founders");
    await act(async () => eraseFromServer());
    expect(localStorage.getItem("fibe-calendar")).toBeNull();
  });
  it("says so when the server does not have a calendar yet", async () => {
    server.beOld();
    await openCalendar();
    expect(screen.getByText("The society's server does not have this yet. It comes with the server's next update")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("reporting a problem", () => {
  const openReport = async () => {
    await allTheWay();
    await press("Back");
    await press("Settings");
    await press("Report a problem");
  };
  const write = async () => {
    await type("Title", "Penalty looks wrong");
    await type("What happened?", "The penalty is shown twice.");
  };
  it("goes through the society's server with its picture, and can be followed", async () => {
    await openReport();
    await press("Send the report");
    expect(screen.getByText("Give it a short title, at least 5 letters")).toBeTruthy();
    await write();
    await fireEvent.press(screen.getByRole("radio", { name: "High" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Unpaid months" }));
    const part = { name: "screenshot.png", type: "image/png", bytes: async () => new Uint8Array(4) };
    jest.mocked(pickPicture).mockResolvedValueOnce({ name: part.name, type: "image/png", uri: "file:///p.png", part });
    await press("Add a screenshot");
    await wait(10);
    expect(screen.getByText("Picture added")).toBeTruthy();
    await press("Send the report");
    await wait(50);
    expect(screen.getByTestId("ticket")).toHaveTextContent("SQ-00001");
    expect(server.reports()[0]).toMatchObject({ queryType: "BUG", priority: "HIGH", module: "Unpaid months", subject: "Penalty looks wrong", appVersion: VERSION });
    expect(server.reports()[0].screenshot).toBeTruthy();
    const sent = requests.find((x) => x.url.endsWith("staff-app/reports"))!;
    // The form names its own border; a type set by hand would make it unreadable.
    expect(sent.headers["Content-Type"]).toBeUndefined();
    await press("See my reports");
    await wait(50);
    await press("SQ-00001, Penalty looks wrong, Open");
    await wait(50);
    expect(screen.getByText("The penalty is shown twice.")).toBeTruthy();
    expect(screen.getByText("Developers' number: FSCS-1")).toBeTruthy();
  });
  it("keeps the text when the server cannot take it, and a second try makes no second ticket", async () => {
    await openReport();
    await write();
    const real = globalThis.fetch;
    // The server gets it, but its answer is lost on the way.
    globalThis.fetch = (async (input: string, init: RequestInit) => {
      const answer = await real(input, init);
      if (init.method === "POST" && String(input).endsWith("staff-app/reports")) throw new TypeError("Network request failed");
      return answer;
    }) as typeof fetch;
    await press("Send the report");
    await wait(20_000);
    expect(screen.getByText("The server does not answer. Check that this phone is on the office Wi-Fi")).toBeTruthy();
    expect(server.reports()).toHaveLength(1);
    globalThis.fetch = real;
    await press("Back");
    await press("Report a problem");
    expect(screen.getByLabelText("What happened?").props.value).toBe("The penalty is shown twice.");
    await press("Send the report");
    await wait(50);
    expect(screen.getByTestId("ticket")).toHaveTextContent("SQ-00001");
    expect(server.reports()).toHaveLength(1);
    await press("Another report");
    expect(screen.getByLabelText("Title").props.value).toBe("");
  });
  it("says so when the server cannot take reports yet, and refuses a wrong picture", async () => {
    server.beOld();
    await openReport();
    await write();
    jest.mocked(pickPicture).mockResolvedValueOnce("tooBig");
    await press("Add a screenshot");
    await wait(10);
    expect(screen.getByText(/larger than 3 MB/)).toBeTruthy();
    await press("Send the report");
    await wait(50);
    expect(screen.getByText(/does not have this yet/)).toBeTruthy();
    expect(screen.getByLabelText("Title").props.value).toBe("Penalty looks wrong");
    expect(pictureType(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBeNull();
    expect(pictureType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  });
  it("needs a sign-in", async () => {
    await start();
    await press("Settings");
    await press("Report a problem");
    expect(screen.getByText(/The server passes it on to the developers/)).toBeTruthy();
    expect(screen.queryByLabelText("Title")).toBeNull();
  });
});

it("shows the profile, calendar and reports in Hindi", async () => {
  await allTheWay();
  await press("Back");
  await openEachInHindi();
  expect([...untranslated]).toEqual([]);
});
/** Every new screen once, in Hindi. */
const openEachInHindi = async () => {
  setLang("hi");
  untranslated.clear();
  await start();
  await digits("4826").catch(() => {});
  await wait(50);
  await press(/^मेरी प्रोफ़ाइल/);
  await press("पीछे");
  await wait(500);
  await press("कैलेंडर");
  await wait(30);
  await press(/^Annual general meeting/);
  await press("पीछे");
  await wait(500);
  await fireEvent.press(screen.getByRole("tab", { name: "और" }));
  await wait(500);
  await press("समस्या बताएँ");
  await press("रिपोर्ट भेजें");
  await type("शीर्षक", "Penalty looks wrong");
  await type("क्या हुआ?", "The penalty is shown twice.");
  await press("रिपोर्ट भेजें");
  await wait(50);
  await press("मेरी रिपोर्ट देखें");
  await wait(50);
  await press(/^SQ-00001/);
  await wait(50);
};
