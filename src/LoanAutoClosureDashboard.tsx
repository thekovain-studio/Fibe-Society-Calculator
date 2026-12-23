import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type RoundingMode = "NEAREST" | "FLOOR" | "CEIL";
type PenaltyTier = "TIER_0" | "TIER_1" | "TIER_2";
type CurrentMonthMode = "AUTO" | "TIER_0" | "TIER_1" | "EXCLUDE";

const FIXED_POLICY = {
  gracePeriodDays: 15,
  tier1RatePercent: 0.25,
  tier2RatePercentMonthly: 1.25,
} as const;

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const round2 = (v: number): number =>
  Math.round((v + Number.EPSILON) * 100) / 100;

const money = (v: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);

const applyLoanRounding = (value: number, mode: RoundingMode): number => {
  if (mode === "FLOOR") return Math.floor(value);
  if (mode === "CEIL") return Math.ceil(value);
  return Math.round(value);
};

const monthIndex = (yyyyMmDd: string): number => {
  const [y, m] = yyyyMmDd.split("-").map(Number);
  return y * 12 + (m - 1);
};

const monthKeyFromIndex = (idx: number): string => {
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
};

const monthLabel = (idx: number): string => {
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${MONTH_NAMES[month - 1]} ${year}`;
};

interface NRRow {
  monthKey: string;
  label: string;
  monthIdx: number;
  duePrincipal: number;
  paidPrincipal: number;
  unpaidPrincipal: number;
  normalInterest: number;
  overdueMonths: number;
  tier: PenaltyTier;
  penaltyAmount: number;
  monthTotalPayable: number;
  isCurrentMonth: boolean;
}

interface CalculationResult {
  n: number;
  monthlyRate: number;
  totalRBInterest: number;
  delayMonths: number;
  delayInterest: number;
  monthlyInterest: number;
  constantEMI: number;
  paidCount: number;
  futureCount: number;
  nrRows: NRRow[];
  activeNRRows: NRRow[];
  nrUnpaidCount: number;
  nrPrincipal: number;
  nrInterest: number;
  totalPenalty: number;
  nrCombinedTotal: number;
  futurePrincipal: number;
  avgRemainingPrincipal: number;
  avgRbInterest: number;
  monthlyInterestDiff: number;
  apInterest: number;
  grossClosurePrincipal: number;
  grossInterestPayable: number;
  netClosurePrincipal: number;
  netClosureInterest: number;
  totalDeductions: number;
  finalClosureAmount: number;
  remainingEmiTotal: number;
  remainingPrincipal: number;
  remainingScheduledInterest: number;
  interestSaved: number;
}

const NumberField = ({
  label,
  value,
  onChange,
  step = "1",
  min = 0,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: string;
  min?: number;
  disabled?: boolean;
}) => (
  <label className="block space-y-1">
    <span className="text-xs font-medium text-slate-400">{label}</span>
    <input
      type="number"
      min={min}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const next = Number(e.target.value);
        onChange(Number.isFinite(next) ? Math.max(min, next) : 0);
      }}
      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white tabular-nums outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
    />
  </label>
);

const Metric = ({
  label,
  value,
  description,
  highlight = false,
}: {
  label: string;
  value: string;
  description?: string;
  highlight?: boolean;
}) => (
  <div
    className={`rounded-xl border p-4 ${
      highlight
        ? "border-cyan-500/50 bg-cyan-500/10"
        : "border-slate-800 bg-slate-900"
    }`}
  >
    <p className="text-xs text-slate-400">{label}</p>
    <p className="mt-2 text-xl font-semibold text-white tabular-nums">
      {value}
    </p>
    {description && (
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    )}
  </div>
);

const tierLabel = (tier: PenaltyTier): string => {
  if (tier === "TIER_1") return "Tier 1";
  if (tier === "TIER_2") return "Tier 2";
  return "Tier 0";
};

const tierBadgeClass = (tier: PenaltyTier): string => {
  if (tier === "TIER_2") return "bg-red-500/10 text-red-300";
  if (tier === "TIER_1") return "bg-amber-500/10 text-amber-300";
  return "bg-slate-800 text-slate-400";
};

const LoanAutoClosureDashboard = () => {
  // Panel 01 — loan configuration
  const [loanAmt, setLoanAmt] = useState(300000);
  const [monthlyPrincipal, setMonthlyPrincipal] = useState(3750);
  const [outstandingPrincipal, setOutstandingPrincipal] = useState(225000);
  const [annualRate, setAnnualRate] = useState(12);
  const [slot, setSlot] = useState<1 | 2>(2);
  const [roundingMode, setRoundingMode] = useState<RoundingMode>("NEAREST");
  const [principalAdjustment, setPrincipalAdjustment] = useState(0);
  const [interestAdjustment, setInterestAdjustment] = useState(0);

  // Panel 02 — NR duration and fixed policy
  const [hasNR, setHasNR] = useState(false);
  const [nrFromDate, setNrFromDate] = useState("2026-09-15");
  const [asOfDate, setAsOfDate] = useState("2026-11-13");
  const [currentMonthMode, setCurrentMonthMode] =
    useState<CurrentMonthMode>("AUTO");
  const [paidOverrides, setPaidOverrides] = useState<Record<string, number>>(
    {}
  );

  const [copied, setCopied] = useState(false);

  const calculations = useMemo<CalculationResult>(() => {
    const n = Math.max(
      1,
      Math.round(loanAmt / Math.max(1, monthlyPrincipal))
    );
    const monthlyRate = annualRate / 1200;
    const totalRBInterest = round2(
      monthlyRate * monthlyPrincipal * ((n * (n + 1)) / 2)
    );
    const delayMonths = slot === 1 ? 1 : 2;
    const delayInterest = round2(loanAmt * monthlyRate * delayMonths);
    const monthlyInterest = applyLoanRounding(
      (totalRBInterest + delayInterest) / n,
      roundingMode
    );
    const constantEMI = round2(monthlyPrincipal + monthlyInterest);
    const paidCount = Math.max(
      0,
      Math.floor(
        (loanAmt - outstandingPrincipal) / Math.max(1, monthlyPrincipal)
      )
    );

    // Date-range NR generator
    let nrRows: NRRow[] = [];
    if (
      hasNR &&
      nrFromDate &&
      asOfDate &&
      nrFromDate <= asOfDate
    ) {
      const startMonthIdx = monthIndex(nrFromDate);
      const endMonthIdx = monthIndex(asOfDate);
      const currentDay = Number(asOfDate.split("-")[2]);

      for (let m = startMonthIdx; m <= endMonthIdx; m += 1) {
        const isCurrentMonth = m === endMonthIdx;
        if (isCurrentMonth && currentMonthMode === "EXCLUDE") continue;

        const monthKey = monthKeyFromIndex(m);
        const duePrincipal = monthlyPrincipal;
        const paidPrincipal = Math.min(
          duePrincipal,
          Math.max(0, paidOverrides[monthKey] ?? 0)
        );
        const unpaidPrincipal = round2(
          Math.max(0, duePrincipal - paidPrincipal)
        );
        const overdueMonths = Math.max(0, endMonthIdx - m);

        let tier: PenaltyTier = "TIER_0";
        let penaltyAmount = 0;

        if (unpaidPrincipal > 0) {
          if (m < endMonthIdx) {
            tier = "TIER_2";
            penaltyAmount = round2(
              unpaidPrincipal *
                (FIXED_POLICY.tier2RatePercentMonthly / 100) *
                overdueMonths
            );
          } else {
            let effectiveTier: PenaltyTier = "TIER_0";
            if (currentMonthMode === "TIER_0") effectiveTier = "TIER_0";
            else if (currentMonthMode === "TIER_1") effectiveTier = "TIER_1";
            else {
              effectiveTier =
                currentDay <= FIXED_POLICY.gracePeriodDays
                  ? "TIER_0"
                  : "TIER_1";
            }

            tier = effectiveTier;
            penaltyAmount =
              effectiveTier === "TIER_1"
                ? round2(
                    unpaidPrincipal * (FIXED_POLICY.tier1RatePercent / 100)
                  )
                : 0;
          }
        }

        const normalInterest = unpaidPrincipal > 0 ? monthlyInterest : 0;
        const monthTotalPayable = round2(
          unpaidPrincipal + normalInterest + penaltyAmount
        );

        nrRows.push({
          monthKey,
          label: monthLabel(m),
          monthIdx: m,
          duePrincipal,
          paidPrincipal,
          unpaidPrincipal,
          normalInterest,
          overdueMonths,
          tier,
          penaltyAmount,
          monthTotalPayable,
          isCurrentMonth,
        });
      }
    }

    const activeNRRows = nrRows.filter(
      (row) => row.unpaidPrincipal > 0
    );
    const nrUnpaidCount = activeNRRows.length;
    const nrPrincipal = round2(
      activeNRRows.reduce((sum, row) => sum + row.unpaidPrincipal, 0)
    );
    const nrInterest = round2(
      activeNRRows.reduce((sum, row) => sum + row.normalInterest, 0)
    );
    const totalPenalty = round2(
      activeNRRows.reduce((sum, row) => sum + row.penaltyAmount, 0)
    );
    const nrCombinedTotal = round2(
      nrPrincipal + nrInterest + totalPenalty
    );

    // Method B — average-principal early closure
    const futureCount = Math.max(0, n - paidCount - nrUnpaidCount);
    const futurePrincipal = round2(
      Math.max(0, outstandingPrincipal - nrPrincipal)
    );
    const avgRemainingPrincipal = round2(
      (futurePrincipal + monthlyPrincipal) / 2
    );
    const avgRbInterest = round2(avgRemainingPrincipal * monthlyRate);
    const monthlyInterestDiff = round2(monthlyInterest - avgRbInterest);
    const apInterest =
      futureCount > 0
        ? applyLoanRounding(
            monthlyInterestDiff * futureCount,
            roundingMode
          )
        : 0;

    const grossClosurePrincipal = outstandingPrincipal;
    const grossInterestPayable = applyLoanRounding(
      nrInterest + apInterest + totalPenalty,
      roundingMode
    );
    const netClosurePrincipal = round2(
      Math.max(0, grossClosurePrincipal - principalAdjustment)
    );
    const netClosureInterest = round2(
      Math.max(0, grossInterestPayable - interestAdjustment)
    );
    const totalDeductions = round2(
      principalAdjustment + interestAdjustment
    );
    const finalClosureAmount = applyLoanRounding(
      netClosurePrincipal + netClosureInterest,
      roundingMode
    );
    const remainingEmiTotal = round2(
      (n - paidCount) * constantEMI
    );
    const remainingPrincipal = round2(
      (n - paidCount) * monthlyPrincipal
    );
    const remainingScheduledInterest = round2(
      remainingEmiTotal - remainingPrincipal
    );
    const interestSaved = Math.max(
      0,
      round2(remainingEmiTotal - finalClosureAmount)
    );

    return {
      n,
      monthlyRate,
      totalRBInterest,
      delayMonths,
      delayInterest,
      monthlyInterest,
      constantEMI,
      paidCount,
      futureCount,
      nrRows,
      activeNRRows,
      nrUnpaidCount,
      nrPrincipal,
      nrInterest,
      totalPenalty,
      nrCombinedTotal,
      futurePrincipal,
      avgRemainingPrincipal,
      avgRbInterest,
      monthlyInterestDiff,
      apInterest,
      grossClosurePrincipal,
      grossInterestPayable,
      netClosurePrincipal,
      netClosureInterest,
      totalDeductions,
      finalClosureAmount,
      remainingEmiTotal,
      remainingPrincipal,
      remainingScheduledInterest,
      interestSaved,
    };
  }, [
    loanAmt,
    monthlyPrincipal,
    outstandingPrincipal,
    annualRate,
    slot,
    roundingMode,
    principalAdjustment,
    interestAdjustment,
    hasNR,
    nrFromDate,
    asOfDate,
    currentMonthMode,
    paidOverrides,
  ]);

  const updatePaidOverride = (monthKey: string, value: number) => {
    setPaidOverrides((current) => ({
      ...current,
      [monthKey]: Math.max(0, value),
    }));
  };

  const resetDashboard = () => {
    setLoanAmt(300000);
    setMonthlyPrincipal(3750);
    setOutstandingPrincipal(225000);
    setAnnualRate(12);
    setSlot(2);
    setRoundingMode("NEAREST");
    setPrincipalAdjustment(0);
    setInterestAdjustment(0);
    setHasNR(false);
    setNrFromDate("2026-09-15");
    setAsOfDate("2026-11-13");
    setCurrentMonthMode("AUTO");
    setPaidOverrides({});
    setCopied(false);
  };

  const copyStatement = async () => {
    const lines = [
      "LOAN AUTO-CLOSURE STATEMENT",
      "----------------------------------------",
      `Loan Amount: ${money(loanAmt)}`,
      `Monthly Principal: ${money(monthlyPrincipal)}`,
      `Outstanding Principal: ${money(outstandingPrincipal)}`,
      `Monthly Interest (intt_amount): ${money(
        calculations.monthlyInterest
      )}`,
      `Constant EMI: ${money(calculations.constantEMI)}`,
      `Duration: ${calculations.n} months (${calculations.paidCount} paid / ${calculations.futureCount} future)`,
      "",
      "NR INSTALLMENTS",
      ...(calculations.activeNRRows.length > 0
        ? calculations.activeNRRows.map(
            (row) =>
              `${row.label}: Unpaid ${money(
                row.unpaidPrincipal
              )} | Interest ${money(row.normalInterest)} | Penalty ${money(
                row.penaltyAmount
              )} | Total ${money(row.monthTotalPayable)}`
          )
        : ["No active NR installments"]),
      `NR Principal: ${money(calculations.nrPrincipal)}`,
      `NR Normal Interest: ${money(calculations.nrInterest)}`,
      `NR Penalty: ${money(calculations.totalPenalty)}`,
      `NR Combined Total: ${money(calculations.nrCombinedTotal)}`,
      "",
      "SETTLEMENT",
      `Gross Closure Principal: ${money(
        calculations.grossClosurePrincipal
      )}`,
      `Gross Closure Interest: ${money(
        calculations.grossInterestPayable
      )}`,
      `Principal Adjustment: ${money(principalAdjustment)}`,
      `Interest Adjustment: ${money(interestAdjustment)}`,
      `Net Closure Principal: ${money(calculations.netClosurePrincipal)}`,
      `Net Closure Interest: ${money(calculations.netClosureInterest)}`,
      `FINAL CLOSURE AMOUNT: ${money(calculations.finalClosureAmount)}`,
      `Interest Saved: ${money(calculations.interestSaved)}`,
    ];
    const text = lines.join("\n");

    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const chartData = [
    {
      name: "Net Early Closure",
      principal: calculations.netClosurePrincipal,
      interest: calculations.netClosureInterest,
    },
    {
      name: "Continuing EMIs",
      principal: calculations.remainingPrincipal,
      interest: calculations.remainingScheduledInterest,
    },
  ];

  const totals = calculations.nrRows.reduce(
    (acc, row) => ({
      due: acc.due + row.duePrincipal,
      paid: acc.paid + row.paidPrincipal,
      unpaid: acc.unpaid + row.unpaidPrincipal,
      interest: acc.interest + row.normalInterest,
      penalty: acc.penalty + row.penaltyAmount,
      total: acc.total + row.monthTotalPayable,
    }),
    { due: 0, paid: 0, unpaid: 0, interest: 0, penalty: 0, total: 0 }
  );

  return (
    <div className="min-h-screen bg-slate-950 p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-400">
              Cooperative Society / Loan Management
            </p>
            <h1 className="mt-2 text-2xl font-bold text-white md:text-3xl">
              Loan Auto-Closure Terminal
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              SEPARATE_INTEREST · Method B average-principal · NR penalty engine
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={copyStatement}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-800"
            >
              {copied ? "Copied" : "Copy Statement"}
            </button>
            <button
              onClick={resetDashboard}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium hover:bg-slate-700"
            >
              Reset
            </button>
          </div>
        </header>

        {/* Hero KPI strip */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Final Closure Amount"
            value={money(calculations.finalClosureAmount)}
            description="Payable after principal and interest adjustments"
            highlight
          />
          <Metric
            label="Outstanding Principal"
            value={money(calculations.grossClosurePrincipal)}
            description="Gross closure principal"
          />
          <Metric
            label="Total Closure Interest"
            value={money(calculations.grossInterestPayable)}
            description="NR normal interest + AP interest + NR penalty"
          />
          <Metric
            label="Estimated Interest Saved"
            value={money(calculations.interestSaved)}
            description="Compared with remaining scheduled EMIs"
          />
        </section>

        {/* Section 01 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-white">
                01 / Loan Configuration &amp; Settlement Adjustments
              </h2>
              <p className="text-xs text-slate-400">
                Core loan variables and separate principal / interest deductions
              </p>
            </div>
            <span className="w-fit rounded-full bg-slate-800 px-3 py-1 text-xs text-cyan-300">
              SEPARATE_INTEREST
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField
              label="Original Sanctioned Loan Amount (₹)"
              value={loanAmt}
              onChange={setLoanAmt}
            />
            <NumberField
              label="Monthly Principal / instal_amt (₹)"
              value={monthlyPrincipal}
              onChange={setMonthlyPrincipal}
            />
            <NumberField
              label="Latest Ledger Outstanding Principal (₹)"
              value={outstandingPrincipal}
              onChange={setOutstandingPrincipal}
            />
            <NumberField
              label="Annual Interest Rate (%)"
              value={annualRate}
              onChange={setAnnualRate}
              step="0.01"
            />

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">
                Disbursement Slot
              </span>
              <select
                value={slot}
                onChange={(e) => setSlot(Number(e.target.value) as 1 | 2)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              >
                <option value={1}>Slot 1 — 1 month delay interest</option>
                <option value={2}>Slot 2 — 2 months delay interest</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">
                Loan Rounding Mode
              </span>
              <select
                value={roundingMode}
                onChange={(e) =>
                  setRoundingMode(e.target.value as RoundingMode)
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              >
                <option value="NEAREST">Nearest rupee</option>
                <option value="FLOOR">Round down</option>
                <option value="CEIL">Round up</option>
              </select>
            </label>

            <NumberField
              label="Principal Adjustment Deduction (₹)"
              value={principalAdjustment}
              onChange={setPrincipalAdjustment}
            />
            <NumberField
              label="Interest Adjustment Deduction (₹)"
              value={interestAdjustment}
              onChange={setInterestAdjustment}
            />
          </div>
        </section>

        {/* Section 02 */}
        <section className="rounded-2xl border border-amber-500/20 bg-slate-900/60 p-5">
          <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-semibold text-white">
                02 / NR Duration &amp; Fixed Penalty Policy
              </h2>
              <p className="text-xs text-slate-400">
                Generate unpaid NR months from a date range using the fixed society policy
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hasNR}
                onChange={(e) => setHasNR(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-cyan-500"
              />
              <span className="text-slate-300">Unpaid NR Installments</span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">
                NR From Date
              </span>
              <input
                type="date"
                value={nrFromDate}
                onChange={(e) => setNrFromDate(e.target.value)}
                disabled={!hasNR}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">
                Till / Closure Calculation Date
              </span>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                disabled={!hasNR}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">
                Current Month Tier Selector
              </span>
              <select
                value={currentMonthMode}
                onChange={(e) =>
                  setCurrentMonthMode(e.target.value as CurrentMonthMode)
                }
                disabled={!hasNR}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="AUTO">Auto by Date</option>
                <option value="TIER_0">Tier 0 · Grace 0%</option>
                <option value="TIER_1">Tier 1 · 0.25%</option>
                <option value="EXCLUDE">Exclude Current Month</option>
              </select>
            </label>

            <div className="rounded-lg border border-slate-700 bg-slate-950 p-3">
              <p className="text-xs text-slate-400">Active NR window</p>
              <p className="mt-2 text-sm font-semibold text-white tabular-nums">
                {hasNR
                  ? `${nrFromDate || "—"} → ${asOfDate || "—"}`
                  : "NR disabled"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {hasNR
                  ? `${calculations.nrRows.length} month(s) generated`
                  : "Enable to generate the NR register"}
              </p>
            </div>
          </div>

          {/* Read-only fixed policy reference */}
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tier 0 · Grace
                </p>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  0%
                </span>
              </div>
              <p className="mt-2 text-sm text-white">
                Days 1–{FIXED_POLICY.gracePeriodDays} of the due month
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No penalty during the grace window
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Tier 1 · Current Month Late
                </p>
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
                  0.25%
                </span>
              </div>
              <p className="mt-2 text-sm text-white">
                Days 16 through month-end
              </p>
              <p className="mt-1 text-xs text-slate-500">
                One-time charge on unpaid installment principal
              </p>
            </div>
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-red-300">
                  Tier 2 · Previous Months
                </p>
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs text-red-300">
                  1.25% / mo
                </span>
              </div>
              <p className="mt-2 text-sm text-white">
                Automatically from the following month
              </p>
              <p className="mt-1 text-xs text-slate-500">
                1.25% × completed overdue months, non-compounded
              </p>
            </div>
          </div>
        </section>

        {/* Section 03 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-white">
                03 / Month-by-Month NR Detail Register
              </h2>
              <p className="text-xs text-slate-400">
                Principal, normal interest and penalty are tracked separately for every month
              </p>
            </div>
            <span className="w-fit rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
              {calculations.nrRows.length} month(s)
            </span>
          </div>

          {calculations.nrRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
              <p className="text-sm text-slate-300">
                No NR installments generated
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Enable Unpaid NR Installments and choose a valid date range.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="border-b border-slate-700 text-xs text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Month &amp; Tag</th>
                    <th className="px-3 py-3 text-right">Due Principal</th>
                    <th className="px-3 py-3 text-right">Paid Principal</th>
                    <th className="px-3 py-3 text-right">Unpaid Principal</th>
                    <th className="px-3 py-3 text-right">Normal Interest</th>
                    <th className="px-3 py-3">Penalty Tier</th>
                    <th className="px-3 py-3 text-right">Penalty Amount</th>
                    <th className="px-3 py-3 text-right">Month Total</th>
                  </tr>
                </thead>
                <tbody>
                  {calculations.nrRows.map((row) => (
                    <tr
                      key={row.monthKey}
                      className="border-b border-slate-800"
                    >
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">
                            {row.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${
                              row.isCurrentMonth
                                ? "bg-cyan-500/10 text-cyan-300"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {row.isCurrentMonth ? "Current Month" : "Previous Month"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                        {money(row.duePrincipal)}
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={row.paidPrincipal}
                          onChange={(e) =>
                            updatePaidOverride(
                              row.monthKey,
                              Number(e.target.value)
                            )
                          }
                          className="ml-auto block w-28 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-right text-white tabular-nums outline-none focus:border-cyan-500"
                        />
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-white tabular-nums">
                        {money(row.unpaidPrincipal)}
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">
                        {money(row.normalInterest)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`w-fit rounded-full px-2 py-0.5 text-xs ${tierBadgeClass(
                              row.tier
                            )}`}
                          >
                            {tierLabel(row.tier)}
                            {row.tier === "TIER_2"
                              ? ` · ${row.overdueMonths} mo`
                              : ""}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {row.overdueMonths} overdue month(s)
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-amber-300 tabular-nums">
                        {money(row.penaltyAmount)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-white tabular-nums">
                        {money(row.monthTotalPayable)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-700 bg-slate-950/80 font-semibold">
                    <td className="px-3 py-3 text-white">Totals</td>
                    <td className="px-3 py-3 text-right text-white tabular-nums">
                      {money(totals.due)}
                    </td>
                    <td className="px-3 py-3 text-right text-white tabular-nums">
                      {money(totals.paid)}
                    </td>
                    <td className="px-3 py-3 text-right text-white tabular-nums">
                      {money(totals.unpaid)}
                    </td>
                    <td className="px-3 py-3 text-right text-white tabular-nums">
                      {money(totals.interest)}
                    </td>
                    <td className="px-3 py-3 text-white">—</td>
                    <td className="px-3 py-3 text-right text-amber-300 tabular-nums">
                      {money(totals.penalty)}
                    </td>
                    <td className="px-3 py-3 text-right text-white tabular-nums">
                      {money(totals.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Unpaid NR Installments"
              value={String(calculations.nrUnpaidCount)}
            />
            <Metric
              label="Total NR Principal"
              value={money(calculations.nrPrincipal)}
            />
            <Metric
              label="NR Normal Interest"
              value={money(calculations.nrInterest)}
            />
            <Metric
              label="Total NR Penalty"
              value={money(calculations.totalPenalty)}
              highlight
            />
          </div>
        </section>

        {/* Section 04 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-white">
              04 / Closure Calculation &amp; Final Settlement
            </h2>
            <p className="text-xs text-slate-400">
              Method B average-principal closure with separated NR interest and penalty
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Total Installments"
              value={String(calculations.n)}
            />
            <Metric
              label="Principal Installments Paid"
              value={String(calculations.paidCount)}
            />
            <Metric
              label="Future Installments"
              value={String(calculations.futureCount)}
            />
            <Metric
              label="Monthly EMI"
              value={money(calculations.constantEMI)}
            />
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-800">
            <div className="grid grid-cols-1 divide-y divide-slate-800 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Interest Breakdown
                </p>
                {[
                  ["Total RB Interest", calculations.totalRBInterest],
                  ["Slot Delay Interest", calculations.delayInterest],
                  ["Monthly Interest", calculations.monthlyInterest],
                  ["Average RB Interest", calculations.avgRbInterest],
                  ["Average-Principal Interest", calculations.apInterest],
                  ["NR Normal Interest", calculations.nrInterest],
                  ["NR Penalty", calculations.totalPenalty],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex justify-between gap-4 border-b border-slate-800 py-2 text-sm last:border-0"
                  >
                    <span className="text-slate-400">{label}</span>
                    <span className="font-medium text-white tabular-nums">
                      {money(Number(value))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Final Settlement
                </p>
                {[
                  [
                    "Gross Closure Principal",
                    calculations.grossClosurePrincipal,
                  ],
                  [
                    "Gross Closure Interest",
                    calculations.grossInterestPayable,
                  ],
                  ["Less: Principal Adjustment", -principalAdjustment],
                  ["Less: Interest Adjustment", -interestAdjustment],
                  ["Net Closure Principal", calculations.netClosurePrincipal],
                  ["Net Closure Interest", calculations.netClosureInterest],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex justify-between gap-4 border-b border-slate-800 py-2 text-sm last:border-0"
                  >
                    <span className="text-slate-400">{label}</span>
                    <span className="font-medium text-white tabular-nums">
                      {Number(value) < 0 ? "−" : ""}
                      {money(Math.abs(Number(value)))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Final Loan Closure Amount
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Net principal + net interest after adjustments
                </p>
              </div>
              <p className="text-3xl font-bold text-white tabular-nums">
                {money(calculations.finalClosureAmount)}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <h3 className="mb-3 text-sm font-semibold text-white">
              Net Early Closure Payout vs. Continuing Remaining EMIs
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" tick={{ fill: "#94a3b8" }} />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#94a3b8" }}
                    tickFormatter={(v) =>
                      "₹" + Number(v).toLocaleString("en-IN")
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#020617",
                      border: "1px solid #1e293b",
                      borderRadius: 8,
                      color: "#e2e8f0",
                    }}
                    formatter={(value: any, name: any) => [
                      money(Number(value)),
                      name === "principal" ? "Principal" : "Interest",
                    ]}
                  />
                  <Legend />
                  <Bar
                    dataKey="principal"
                    stackId="a"
                    fill="#0ea5e9"
                    name="Principal"
                  />
                  <Bar
                    dataKey="interest"
                    stackId="a"
                    fill="#10b981"
                    name="Interest"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Section 05 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-lg font-semibold text-white">
            05 / Calculation Trace &amp; Policy Notes
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Intermediate audit values for the live closure calculation
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [
                "Monthly Interest Difference",
                money(calculations.monthlyInterestDiff),
              ],
              [
                "Average Remaining Principal",
                money(calculations.avgRemainingPrincipal),
              ],
              ["Future Principal", money(calculations.futurePrincipal)],
              ["Delay Months", String(calculations.delayMonths)],
              [
                "Remaining Scheduled EMIs",
                money(calculations.remainingEmiTotal),
              ],
              ["Total Adjustments", money(calculations.totalDeductions)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-950 p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <h3 className="text-sm font-semibold text-amber-200">
              Fixed society penalty policy &amp; implementation notes
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-400">
              <li>
                Tier 0 grace applies from day 1 through day 15 of the due
                month at 0% penalty.
              </li>
              <li>
                Tier 1 applies from day 16 through month-end as a one-time
                0.25% charge on unpaid installment principal.
              </li>
              <li>
                Tier 2 starts in the following calendar month at 1.25% per
                completed overdue month, non-compounded, replacing Tier 1.
              </li>
              <li>
                Normal NR interest is kept strictly separate from penalty and
                remains part of the closure calculation.
              </li>
              <li>
                Partial principal payments entered per month reduce the
                penalty base and the NR principal for that month.
              </li>
              <li>
                Penalty is calculated on unpaid installment principal, not the
                entire outstanding loan balance.
              </li>
            </ul>
          </div>
        </section>

        <footer className="border-t border-slate-800 pt-4 text-center text-xs text-slate-600">
          Loan Auto-Closure Terminal · Calculation preview only · Not connected
          to the production loan ledger
        </footer>
      </div>
    </div>
  );
};

export { LoanAutoClosureDashboard };
export default LoanAutoClosureDashboard;