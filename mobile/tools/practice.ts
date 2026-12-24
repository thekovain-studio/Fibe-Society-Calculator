/*
 * A pretend society server for trying the app before the real one is ready.
 * It gives the same answers as the main system and `docs/staff-app-api.md`.
 * Every member, loan and password here is made up.
 */

export interface Answer {
  status: number;
  body: unknown;
}
type Headers = Record<string, string | undefined>;

const PASSWORD = "practice";
/** Each person shows another way a sign-in can go. */
const USERS: Record<string, { fullName: string; role?: string; can?: string[]; then: "in" | "code" | "enrol" | "off" | "noRight" }> = {
  staff: { fullName: "Asha Practice", role: "accountant", then: "in" },
  // Someone whose user rights leave most pages out.
  limited: { fullName: "Devi Practice", role: "clerk", can: ["STAFF_MOBILE_APP", "SAAKH_SCORE"], then: "in" },
  twostep: { fullName: "Ravi Practice", then: "code" },
  newstep: { fullName: "Meena Practice", then: "enrol" },
  off: { fullName: "Old Practice", then: "off" },
  noright: { fullName: "Kiran Practice", then: "noRight" },
};
export const PRACTICE_CODE = "PRACTICE";
const AUTHENTICATOR = "123456";

const loanType = (code: string, rate: number, maxAmount: number, maxInstallments: number) => ({
  code,
  name: code,
  rate,
  penalRate: 2,
  graceDays: 10,
  smPct: 2,
  smDiv: 1,
  maxAmount,
  maxInstallments,
});
const RULES = {
  asOf: "2026-04-01",
  loanTypes: {
    RLN: loanType("RLN", 11, 1_500_000, 120),
    ALN: loanType("ALN", 10, 50_000, 10),
    ELN: loanType("ELN", 9, 500_000, 60),
  },
  slot: { startDay: 16, endDay: 5, slot1DelayMonths: 1, slot2DelayMonths: 2 },
  roundingMode: "NEAREST",
  penaltyEnabled: true,
  eligibility: { maxLimit: 1_500_000, rdPct: 10, sharePct: 5, shortfallMode: "DEDUCT", limitCalc: "TOTAL", shareMinBalance: 500 },
  rd: { rate: 8, minBalanceAfterWithdrawal: 1000 },
  loanAgainstRd: { pct: 80, ceiling: 500_000 },
  oldEmiFlagTolerance: 1,
};

const monthsAgo = (n: number) => {
  const d = new Date();
  const at = new Date(d.getFullYear(), d.getMonth() - n, 1);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}`;
};
const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
const MEMBERS = () => [
  {
    memberNo: "1001",
    name: "Sunita Example",
    joinedOn: "2015-06-01",
    // Amounts come as text here, the way the database writes them.
    loans: [
      {
        type: "RLN", caseNo: "R-501", amount: "300000.00", monthlyPrincipal: "3750.00", principalOwed: "225000.00", rate: "11.00", slot: 1,
        unpaidMonths: [{ month: monthsAgo(3), paid: 0 }, { month: monthsAgo(2), paid: 1500 }],
        // The society's penalty is not the one this app would use, so the amounts differ on purpose.
        monthlyInterest: "1427.00", monthsLeft: 58, closingAmount: "250790.00", interestDue: "2854.00", penaltyDue: "300.00",
        rdHeld: 0,
      },
    ],
    rd: { balance: "42000.00", locked: "0.00" },
    shares: { balance: "15000.00" },
  },
  {
    memberNo: "1002",
    name: "Imran Example",
    joinedOn: "2019-01-15",
    loans: [
      { type: "RLN", caseNo: "R-502", amount: 500000, monthlyPrincipal: 5000, principalOwed: 410000, rate: 11, slot: 2, unpaidMonths: [], rdHeld: 0 },
      { type: "ELN", caseNo: "E-77", amount: 40000, monthlyPrincipal: 2000, principalOwed: 18000, rate: 9, slot: 1, unpaidMonths: [], rdHeld: 22500 },
    ],
    rd: { balance: 60000, locked: 22500 },
    shares: { balance: 25000 },
  },
  {
    memberNo: "1003",
    name: "Lata Example",
    joinedOn: "2021-08-20",
    loans: [{ type: "RLN", caseNo: "R-503", amount: 200000, monthlyPrincipal: null, principalOwed: 90000, rate: 11, slot: 1, unpaidMonths: [], rdHeld: 0 }],
    rd: { balance: 12000, locked: 0 },
    shares: { balance: 10000 },
  },
  {
    memberNo: "1005",
    name: "Noor Example",
    joinedOn: "2012-03-10",
    // An older loan whose EMI follows neither slot. Only the server can work it out.
    loans: [
      {
        type: "RLN", caseNo: "R-505", amount: 100000, monthlyPrincipal: 2000, principalOwed: 60000, rate: 11, slot: null,
        unpaidMonths: [], monthlyInterest: 700, monthsLeft: 30, closingAmount: 72615, interestDue: 0, penaltyDue: 0, rdHeld: null,
        note: "The monthly interest of this loan follows neither slot 1 nor slot 2.",
      },
      { type: "ALN", caseNo: "A-9", amount: 20000, monthlyPrincipal: 2000, principalOwed: null, rate: 10, slot: 1, unpaidMonths: [], monthlyInterest: 100, monthsLeft: null, closingAmount: null, interestDue: 0, penaltyDue: 0, rdHeld: 0, note: "The ledger shows this loan as repaid. Check it on the desktop." },
    ],
    rd: { balance: 20000, locked: null },
    shares: { balance: 9000 },
  },
  { memberNo: "1004", name: "George Example", joinedOn: "2024-02-05", loans: [], rd: { balance: 5000, locked: 0 }, shares: { balance: 5000 } },
];

const dayFromNow = (n: number) => {
  const d = new Date();
  const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((x) => String(x).padStart(2, "0")).join("-");
};
const EVENTS = () =>
  [
    { id: 1, title: "Founders' Day", startDate: dayFromNow(0), endDate: dayFromNow(0), type: "HOLIDAY", message: "The office is closed.", internalNote: "" },
    { id: 2, title: "Annual general meeting", startDate: dayFromNow(1), endDate: dayFromNow(1), type: "MEETING", message: "11 am in the main hall.", internalNote: "Bring the printed accounts" },
    { id: 3, title: "Audit of the books", startDate: dayFromNow(9), endDate: dayFromNow(12), type: "AUDIT", message: "", internalNote: "" },
    { id: 4, title: "Spring holiday", startDate: dayFromNow(75), endDate: dayFromNow(75), type: "HOLIDAY", message: "", internalNote: "" },
  ].map((x) => ({ ...x, audience: "EVERYONE", daysLeft: 0, ongoing: false, past: false, reminding: false }));

/** What only some user rights open, named as the desktop's windows. */
const RIGHTS: Array<[RegExp, string]> = [
  [/^members\/\d+\/saakh$/, "SAAKH_SCORE"],
  [/^members\/\d+\/ledger$/, "MEMBER_LEDGER"],
  [/^retiring$/, "MEMBER_STATUS"],
  [/^insurance$/, "GROUP_INSURANCE"],
];
const balance = (x: unknown) => Number((x as { balance?: unknown })?.balance ?? 0);
type Member = ReturnType<typeof MEMBERS>[number];

const eligibility = (m: Member, type: string, amount: number) => {
  const rdNow = balance(m.rd);
  if (type === "ELN") {
    const locked = Number((m.rd as { locked?: unknown }).locked ?? 0);
    const free = rdNow - locked;
    const most = Math.max(0, Math.floor(Math.min(free * 0.8, free - 1000)));
    return { ruleApplies: true, rdBacked: true, loanAmount: amount, totalRd: rdNow, lockedRd: locked, freeRd: free, maxLoanAmount: most, totalExposure: amount, maxLimit: most, netDisbursement: amount, isEligible: most > 0 && amount <= most, message: "" };
  }
  const maxLimit = type === "ALN" ? 50_000 : 1_500_000;
  const existing = m.loans.filter((x) => x.type === type).reduce((n, x) => n + Number(x.principalOwed ?? 0), 0);
  const total = existing + amount;
  const [requiredRd, requiredShare, shares] = [total * 0.1, total * 0.05, balance(m.shares)];
  const [rdShortfall, shareShortfall] = [Math.max(0, requiredRd - rdNow), Math.max(0, requiredShare - shares)];
  const isEligible = total <= maxLimit;
  return {
    ruleApplies: true, loanAmount: amount, existingOutstanding: existing, totalExposure: total, sanctionedNotPaid: 0, maxLimit, withinMaxLimit: isEligible,
    rdPct: 10, requiredRd, currentRd: rdNow, rdShortfall, sharePct: 5, requiredShare, currentShare: shares, shareShortfall,
    shortfallMode: "DEDUCT", totalShortfall: rdShortfall + shareShortfall, netDisbursement: Math.max(0, amount - rdShortfall - shareShortfall), isEligible,
    message: isEligible ? "" : `The total is over the limit of ₹${maxLimit.toLocaleString("en-IN")}.`,
  };
};
const saakh = (m: Member) => {
  const poor = m.memberNo === "1001";
  const f = (name: string, score: number, maxScore: number, description: string) => ({ name, score, maxScore, description, status: score / maxScore >= 0.8 ? "good" : score / maxScore >= 0.45 ? "average" : "poor" });
  const factors = [
    f("Repayment Punctuality", poor ? 1.8 : 2.7, 3, "Average 62% repaid across 2 loans"),
    f("Penalty History", poor ? 0.8 : 2, 2, poor ? "1 active loan carries a penalty" : "No penalty on active loans"),
    f("Active Loan Load", 1.1, 1.5, "Running loans: 1"),
    f("Savings & Share Capital", 0.9, 1.5, "Shares and RD together"),
    f("Membership Tenure", 1, 1, `Member since ${m.joinedOn}`),
    f("Guarantor Reliability", 0.7, 1, "Not a guarantor for any member"),
  ];
  const totalScore = Math.round(factors.reduce((n, x) => n + x.score, 0) * 10) / 10;
  const good = totalScore >= 7;
  return {
    mbno: m.memberNo, totalScore, tier: good ? "Gold" : "Silver", factors,
    eligibility: { eligible: good ? "YES" : "CONDITIONAL", recommendedAmount: good ? 180_000 : 57_000, recommendedTenure: good ? 48 : 24, reason: "" },
    improvementTips: poor ? ["Clear penalty dues on active loans to raise the penalty score."] : [],
  };
};
const ledger = (from: string, to: string) => {
  const entries = Array.from({ length: 14 }, (_, back) => monthsAgo(back))
    .reverse()
    .flatMap((month, i) => [
      { date: `${month}-05`, accountHead: "Recurring deposit", voucherNo: `JV-${210 + i}`, particulars: "Salary recovery", debit: 0, credit: 1500, code: "RD" },
      { date: `${month}-05`, accountHead: "Regular loan", voucherNo: `JV-${210 + i}`, particulars: "Instalment", debit: 0, credit: 5177, code: "RLN" },
      ...(i % 6 === 2 ? [{ date: `${month}-18`, accountHead: "Recurring deposit", voucherNo: `CV-${40 + i}`, particulars: "Withdrawal", debit: 4000, credit: 0, code: "RD" }] : []),
    ])
    .filter((x) => x.date >= from && x.date <= to);
  return { fromDate: from, toDate: to, entries, totalDebits: entries.reduce((n, x) => n + x.debit, 0), totalCredits: entries.reduce((n, x) => n + x.credit, 0) };
};
const RETIRING = (): Record<string, Array<Record<string, unknown>>> => ({
  upcoming: [
    { memberNo: "1005", name: "Noor Example", officeName: "Main office", retirementDate: dayFromNow(18), rdBalance: 20000, loanBalance: 60000 },
    { memberNo: "1002", name: "Imran Example", officeName: "North branch", retirementDate: dayFromNow(140), rdBalance: 60000, loanBalance: 428000 },
  ],
  "retired-rd": [{ memberNo: "1003", name: "Lata Example", officeName: "Main office", retirementDate: dayFromNow(-40), rdBalance: 12000, loanBalance: 0 }],
  ready: [],
});
const NOTICES = () => [
  { id: 1, title: "Closing of the books on Friday", message: "Please pass all vouchers by 4 pm.", type: "warning", postedBy: "manager", isPrivate: false, isImportant: true, createdAt: new Date().toISOString() },
  { id: 2, title: "New share certificates", message: "The printed forms are in the second cupboard.", type: "info", postedBy: "accounts", isPrivate: false, isImportant: false, createdAt: new Date().toISOString() },
  { id: 3, title: "Call the auditor", message: "About the RD schedule.", type: "info", postedBy: "staff", isPrivate: true, isImportant: false, createdAt: new Date().toISOString() },
];
const ALERTS = () => [
  { id: 11, severity: "error", title: "Yesterday's day is not closed", body: "Run the day end on the desktop.", memberNo: null, memberName: null, createdAt: new Date().toISOString() },
  { id: 12, severity: "warning", title: "Noor Example retires soon", body: "A loan is still running.", memberNo: "1005", memberName: "Noor Example", createdAt: new Date().toISOString() },
];
const INSURANCE = {
  currentYearcode: 27,
  years: [
    { yearcode: 27, label: "2026-27", run: { lumpSum: "240000.00", perMemberAmount: "500.00", chargedMembers: 480, totalCharged: "239200.00", postingDate: "2026-04-10", voucherNo: "JV-12" } },
    { yearcode: 26, label: "2025-26", run: { lumpSum: "210000.00", perMemberAmount: "450.00", chargedMembers: 466, totalCharged: "208900.00", postingDate: "2025-04-11", voucherNo: "JV-9" } },
  ],
};
const FIGURES = () => ({
  deposits: { savings: { count: 212, amount: 1_840_000 }, shares: 7_260_000, compulsory: 18_450_000 },
  applications: { pending: { count: 4, amount: 860_000 }, sanctioned: { count: 2, amount: 400_000 }, disbursedThisMonth: { count: 7, amount: 1_950_000 } },
  members: { newThisMonth: 3, newLastMonth: 5 },
  demand: { demand: 2_480_000, recovered: 2_130_000, members: 465 },
  rdDues: { members: 480, expected: 720_000, paid: 655_500, paidMembers: 437, partialMembers: 6, unpaidMembers: 37 },
  cash: [[-6, 84_000, 61_000, 212_400], [-5, 46_500, 90_000, 168_900], [-4, 120_000, 38_700, 250_200], [-3, 32_000, 54_100, 228_100], [-2, 61_400, 47_000, 242_500], [-1, 28_900, 12_800, 258_600], [0, 73_200, 45_000, 286_800]].map(
    ([n, receipts, payments, closing]) => ({ date: dayFromNow(n), opening: 0, receipts, payments, closing })
  ),
});

export const practice = () => {
  let count = 0;
  const secret = (kind: string) => `${kind}-${++count}-${Math.random().toString(36).slice(2, 10)}`;
  const phones = new Set<string>();
  const waiting = new Map<string, string>();
  /** Sessions by the refresh token that may still be used. Used ones stay known, to catch a copy. */
  const sessions = new Map<string, { user: string; id: string; used: boolean }>();
  const access = new Map<string, string>();
  const wrong = new Map<string, number>();
  const closed = new Set<string>();
  const reports: Array<Record<string, unknown> & { id: number; user: string; clientRef: string }> = [];
  /** The main system without the pages for reports and the calendar. */
  let old = false;
  let appLockMinutes: number | undefined = 1440;

  const ok = (data: unknown, status = 200): Answer => ({
    status,
    body: { success: true, statusCode: status, message: "OK", data, timestamp: new Date().toISOString() },
  });
  const no = (status: number, message: string, code = ""): Answer => ({ status, body: { statusCode: status, error: "Error", message, code } });

  const session = (user: string, id = secret("session")) => {
    const [accessToken, refreshToken] = [secret("access"), secret("refresh")];
    access.set(accessToken, id);
    sessions.set(refreshToken, { user, id, used: false });
    return { accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900, user: { id: 1, username: user, fullName: USERS[user].fullName, role: USERS[user].role ?? "clerk", email: `${user}@example.com`, allowedActions: USERS[user].can ?? null } };
  };

  const answer = (method: string, path: string, headers: Headers, body: Record<string, unknown> = {}): Answer => {
    const url = new URL(path, "http://practice");
    const page = `${method} ${url.pathname.replace(/^\/api\/v1\//, "")}`;
    if (page === "GET staff-app/hello")
      return ok({ serverId: "practice-server", societyName: "Practice Society", interfaceVersion: 1, oldestAppVersion: "1.0.0", appLockMinutes });
    if (page === "POST staff-app/pair") {
      if (body.code !== PRACTICE_CODE) return no(400, "This code is wrong or no longer valid", "PAIR_CODE_INVALID");
      const phoneSecret = secret("phone");
      phones.add(phoneSecret);
      return ok({ phoneId: phones.size, phoneSecret }, 201);
    }
    if (!phones.has(headers["x-staff-phone"] ?? "")) return no(403, "This phone is not approved", "PHONE_NOT_APPROVED");

    if (page === "POST auth/login") {
      const name = String(body.username);
      const user = Object.hasOwn(USERS, name) ? USERS[name] : undefined;
      if ((wrong.get(name) ?? 0) >= 5) return no(429, "Too many failed sign-in attempts. Try again in 15 minute(s).", "TOO_MANY_REQUESTS");
      if (!user || body.password !== PASSWORD) {
        wrong.set(name, (wrong.get(name) ?? 0) + 1);
        return no(401, "Invalid credentials", "UNAUTHORIZED");
      }
      wrong.delete(name);
      if (user.then === "off") return no(401, "User account is disabled", "UNAUTHORIZED");
      if (user.then === "noRight") return no(403, "You do not have access to this page", "MENU_RIGHT_REQUIRED");
      const challengeToken = secret("challenge");
      if (user.then === "enrol") return ok({ requires2faEnrol: true, challengeToken, username: name });
      if (user.then === "code") {
        waiting.set(challengeToken, name);
        return ok({ requires2fa: true, challengeToken, username: name, rememberDays: 30 });
      }
      return ok(session(name));
    }
    if (page === "POST auth/2fa/login/verify") {
      const name = waiting.get(String(body.challengeToken));
      if (!name) return no(401, "Sign-in step expired. Please sign in again.", "UNAUTHORIZED");
      if (body.code !== AUTHENTICATOR) return no(401, "Invalid authentication code", "UNAUTHORIZED");
      waiting.delete(String(body.challengeToken));
      return ok(session(name));
    }
    if (page === "POST auth/refresh") {
      const old = sessions.get(String(body.refreshToken));
      if (old?.used) closed.add(old.id);
      if (!old || closed.has(old.id)) return no(401, "Session is no longer valid", "UNAUTHORIZED");
      old.used = true;
      return ok(session(old.user, old.id));
    }

    const id = access.get((headers.authorization ?? "").replace("Bearer ", ""));
    if (!id || closed.has(id)) return no(401, "Unauthorized", "UNAUTHORIZED");
    if (page === "POST auth/logout") {
      closed.add(id);
      return ok(null);
    }
    if (page === "GET staff-app/rules") return ok(RULES);
    if (page === "GET staff-app/members") {
      const words = (url.searchParams.get("q") ?? "").toLowerCase();
      return ok(
        MEMBERS()
          .filter((m) => m.name.toLowerCase().includes(words) || m.memberNo.startsWith(words))
          .map(({ memberNo, name }) => ({ memberNo, name }))
      );
    }
    const path1 = page.replace(/^\w+ staff-app\//, "");
    const mine = [...sessions.values()].find((x) => x.id === id)!.user;
    if (!old && path1.startsWith("calendar/")) {
      const [year, month] = [url.searchParams.get("year"), (url.searchParams.get("month") ?? "").padStart(2, "0")];
      const in_ = (from: string, to: string) => EVENTS().filter((x) => x.startDate <= to && x.endDate >= from);
      if (path1 === "calendar/month") return ok(in_(`${year}-${month}-01`, `${year}-${month}-31`));
      if (path1 === "calendar/holidays") return ok(in_(`${year}-01-01`, `${year}-12-31`).filter((x) => x.type === "HOLIDAY"));
      if (path1 === "calendar/upcoming") return ok(in_(dayFromNow(0), dayFromNow(Number(url.searchParams.get("days")))));
    }
    if (!old && page === "POST staff-app/reports") {
      if (String(body.subject ?? "").length < 5 || String(body.description ?? "").length < 10) return no(400, "subject or description is too short", "BAD_REQUEST");
      let report = reports.find((x) => x.clientRef === body.clientRef && x.user === mine);
      if (!report) {
        report = { ...body, id: reports.length + 1, user: mine, clientRef: String(body.clientRef), status: "OPEN", jiraKey: null, createdAt: new Date().toISOString() };
        reports.push(report);
      }
      return ok({ id: report.id, ticketNo: `SQ-${String(report.id).padStart(5, "0")}`, status: report.status, createdAt: report.createdAt }, 201);
    }
    if (!old && page === "GET staff-app/reports")
      return ok(
        reports
          .filter((x) => x.user === mine)
          .map(({ screenshot: _, user: __, ...x }) => ({ ...x, jiraKey: `FSCS-${x.id}` }))
          .reverse()
      );
    const about = !old && reports.find((x) => page === `GET staff-app/reports/${x.id}/history` && x.user === mine);
    if (about) return ok([{ id: 1, status: "OPEN", source: "CREATED", changedAt: about.createdAt }]);
    const right = RIGHTS.find(([path]) => path.test(path1))?.[1];
    if (right && USERS[mine].can && !USERS[mine].can.includes(right)) return no(403, "You do not have access to this page", "MENU_RIGHT_REQUIRED");
    if (!old && method === "GET") {
      const [, number, what] = path1.match(/^members\/(\d+)\/(\w+)$/) ?? [];
      const m = MEMBERS().find((x) => x.memberNo === number);
      if (m && what === "eligibility") return ok(eligibility(m, url.searchParams.get("loanType") ?? "", Number(url.searchParams.get("amount"))));
      if (m && what === "saakh") return ok(saakh(m));
      if (m && what === "ledger") return ok(ledger(url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? ""));
      if (m && what === "status") return ok({ memberNo: number, active: true, retirementDate: number === "1005" ? dayFromNow(18) : dayFromNow(4000), retired: false });
      if (path1 === "notices") return ok(NOTICES());
      if (path1 === "alerts") return ok({ total: ALERTS().length, rows: ALERTS() });
      if (path1 === "retiring") {
        const rows = RETIRING()[url.searchParams.get("category") ?? ""] ?? [];
        return ok({ rows, total: rows.length, limit: 200, offset: 0 });
      }
      if (path1 === "insurance") return ok(INSURANCE);
      if (path1 === "figures") return ok(FIGURES());
    }
    const member = MEMBERS().find((m) => page === `GET staff-app/members/${m.memberNo}`);
    if (member) return ok({ ...member, asOf: today() });
    return no(404, "Not found", "NOT_FOUND");
  };

  return {
    answer,
    /** For the tests: what an administrator, or time, can do. */
    lockAfter: (minutes: number | undefined) => void (appLockMinutes = minutes),
    beOld: () => void (old = true),
    reports: () => reports,
    blockPhones: () => phones.clear(),
    endSessions: () => sessions.forEach((x) => closed.add(x.id)),
    expireAccess: () => access.clear(),
    openSessions: () => new Set([...sessions.values()].map((x) => x.id).filter((x) => !closed.has(x))).size,
  };
};
