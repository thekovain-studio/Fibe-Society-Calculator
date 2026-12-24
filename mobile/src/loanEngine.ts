export type RoundingMode = "NEAREST" | "FLOOR" | "CEIL";
export type PenaltyTier = "TIER_0" | "TIER_1" | "TIER_2";
export type CurrentMonthMode = "AUTO" | "TIER_0" | "TIER_1" | "EXCLUDE";

export const FIXED_POLICY = {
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

/** More than any society has. A larger figure is a mistake, and paise would get lost in it. */
export const MOST = 1e13;

export const round2 = (v: number): number =>
  Math.round((v + Number.EPSILON) * 100) / 100;

/** Digits in Indian groups: 1234567 becomes 12,34,567. */
export const groupDigits = (digits: string): string =>
  digits.length <= 3
    ? digits
    : `${digits.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ",")},${digits.slice(-3)}`;

/** Written out here because older phones differ in how they format rupees. */
export const money = (v: number): string => {
  const [rupees, paise] = Math.abs(v).toFixed(2).split(".");
  const sign = v < 0 && Number(`${rupees}.${paise}`) > 0 ? "-" : "";
  return `${sign}₹${groupDigits(rupees)}.${paise}`;
};

export const applyLoanRounding = (
  value: number,
  mode: RoundingMode
): number => {
  if (mode === "FLOOR") return Math.floor(value);
  if (mode === "CEIL") return Math.ceil(value);
  return Math.round(value);
};

export const monthIndex = (yyyyMmDd: string): number => {
  const [y, m] = yyyyMmDd.split("-").map(Number);
  return y * 12 + (m - 1);
};

export const monthKeyFromIndex = (idx: number): string => {
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
};

export const monthLabel = (idx: number): string => {
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${MONTH_NAMES[month - 1]} ${year}`;
};

export interface NRInterval {
  fromDate: string;
  toDate: string;
}

export interface NRRow {
  monthKey: string;
  label: string;
  monthIdx: number;
  intervalIndex: number;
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

export interface LoanInputs {
  loanAmt: number;
  monthlyPrincipal: number;
  outstandingPrincipal: number;
  annualRate: number;
  slot: 1 | 2;
  roundingMode: RoundingMode;
  principalAdjustment: number;
  interestAdjustment: number;
  hasNR: boolean;
  nrIntervals?: NRInterval[];
  /** Legacy single-interval input kept for compatibility. */
  nrFromDate?: string;
  asOfDate: string;
  currentMonthMode: CurrentMonthMode;
  paidOverrides: Record<string, number>;
}

export interface CalculationResult {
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

export function computeLoanClosure(inputs: LoanInputs): CalculationResult {
  const {
    loanAmt,
    monthlyPrincipal,
    outstandingPrincipal,
    annualRate,
    slot,
    roundingMode,
    principalAdjustment,
    interestAdjustment,
    hasNR,
    nrIntervals,
    nrFromDate,
    asOfDate,
    currentMonthMode,
    paidOverrides,
  } = inputs;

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
  // The small allowance keeps 21 paid instalments from dividing out as 20.999999.
  const paidCount = Math.max(
    0,
    Math.floor(
      (loanAmt - outstandingPrincipal) / Math.max(1, monthlyPrincipal) + 1e-6
    )
  );

  const nrRows: NRRow[] = [];
  if (hasNR && asOfDate) {
    const asOfMonthIdx = monthIndex(asOfDate);
    const currentDay = Number(asOfDate.split("-")[2]);
    const intervals: NRInterval[] =
      nrIntervals && nrIntervals.length > 0
        ? nrIntervals
        : nrFromDate
        ? [{ fromDate: nrFromDate, toDate: asOfDate }]
        : [];
    const seenMonths = new Set<string>();

    intervals.forEach((interval, intervalIdx) => {
      if (!interval.fromDate || !interval.toDate) return;
      if (interval.fromDate > interval.toDate) return;

      const startMonthIdx = monthIndex(interval.fromDate);
      const endMonthIdx = Math.min(
        monthIndex(interval.toDate),
        asOfMonthIdx
      );

      for (let m = startMonthIdx; m <= endMonthIdx; m += 1) {
        const monthKey = monthKeyFromIndex(m);
        if (seenMonths.has(monthKey)) continue;
        seenMonths.add(monthKey);

        const isCurrentMonth = m === asOfMonthIdx;
        if (isCurrentMonth && currentMonthMode === "EXCLUDE") continue;

        const duePrincipal = monthlyPrincipal;
        const paidPrincipal = Math.min(
          duePrincipal,
          Math.max(0, paidOverrides[monthKey] ?? 0)
        );
        const unpaidPrincipal = round2(
          Math.max(0, duePrincipal - paidPrincipal)
        );
        const overdueMonths = Math.max(0, asOfMonthIdx - m);

        let tier: PenaltyTier = "TIER_0";
        let penaltyAmount = 0;

        if (unpaidPrincipal > 0) {
          if (m < asOfMonthIdx) {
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
          intervalIndex: intervalIdx + 1,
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
    });

    nrRows.sort((a, b) => a.monthIdx - b.monthIdx);
  }

  const activeNRRows = nrRows.filter((row) => row.unpaidPrincipal > 0);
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
  const nrCombinedTotal = round2(nrPrincipal + nrInterest + totalPenalty);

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
      ? applyLoanRounding(monthlyInterestDiff * futureCount, roundingMode)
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
  const totalDeductions = round2(principalAdjustment + interestAdjustment);
  const finalClosureAmount = applyLoanRounding(
    netClosurePrincipal + netClosureInterest,
    roundingMode
  );
  const remainingEmiTotal = round2((n - paidCount) * constantEMI);
  const remainingPrincipal = round2((n - paidCount) * monthlyPrincipal);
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
}
