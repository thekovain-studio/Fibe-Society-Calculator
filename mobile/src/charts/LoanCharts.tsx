import { useMemo } from "react";
import { closeLater } from "../closing";
import { principalAfter, realInterest } from "../explain";
import { longDate, monthYear, t } from "../i18n";
import { money, type CalculationResult, type NRRow } from "../loanEngine";
import type { LoanForm } from "../loanForm";
import { Line } from "../ui/controls";
import { Money, T } from "../ui/Text";
import { Figure, Readout } from "./parts";
import { TickBars } from "./TickBars";
import { useScrub } from "./useScrub";

/** The most marks that stay separate on a small phone. */
const MOST = 60;

/** Months to draw: all of them, or an even spread on long loans. Ends always included. */
export const spreadMonths = (n: number): number[] => {
  const count = Math.min(MOST, n);
  return Array.from({ length: count }, (_, i) =>
    count === 1 ? 1 : 1 + Math.round((i * (n - 1)) / (count - 1))
  );
};

const nearest = (months: number[], month: number) =>
  months.reduce((best, m, i) => (Math.abs(m - month) < Math.abs(months[best] - month) ? i : best), 0);

/** Equal interest in every EMI against the real interest, which starts high and falls. */
export const InterestChart = ({ form, calc }: { form: LoanForm; calc: CalculationResult }) => {
  const months = useMemo(() => spreadMonths(calc.n), [calc.n]);
  const due = calc.paidCount + calc.nrUnpaidCount;
  const scrub = useScrub(months.length, nearest(months, Math.max(1, due)));
  const month = months[scrub.at];
  const real = months.map((m) => realInterest(form.loanAmt, calc, m));
  const most = Math.max(1, calc.monthlyInterest, ...real);
  const collected = due * calc.monthlyInterest;
  const title = t("Month {n} of {total}", { n: month, total: calc.n });

  return (
    <>
      <Readout title={title}>
        <Figure label={t("Real interest")} value={real[scrub.at]} color="faint" />
        <Figure label={t("Interest in the EMI")} value={calc.monthlyInterest} color="ink" line />
      </Readout>
      <TickBars
        scrub={scrub}
        label={t("Real interest")}
        valueText={`${title}, ${money(real[scrub.at])}`}
        level={calc.monthlyInterest / most}
        bars={real.map((value, i) => ({ height: value / most, color: months[i] <= due ? "faint" : "tick" }))}
        ends={["1", String(calc.n)]}
        now={{ at: due / calc.n, label: t("Now") }}
      />
      <Line
        label={t("Interest due up to now")}
        note={t("Includes the payout slot")}
        value={<Money value={collected + calc.apInterest} />}
      />
      <Line label={t("Interest in the EMIs up to now")} value={<T weight={500}>− <Money value={collected} /></T>} />
      <Line strong label={t("Interest for closing early")} value={<Money value={calc.apInterest} size={17} weight={600} />} />
    </>
  );
};

export const waitMonths = (futureCount: number) =>
  Array.from({ length: Math.max(0, Math.min(13, futureCount)) }, (_, i) => i);

/** What each month of waiting adds. */
export const WaitChart = ({ form, calc }: { form: LoanForm; calc: CalculationResult }) => {
  const later = useMemo(
    () => closeLater(form, waitMonths(calc.futureCount)).filter((x) => x.months > 0),
    [form, calc.futureCount]
  );
  const scrub = useScrub(later.length, 2);
  const chosen = later[scrub.at];
  if (!chosen) return null;
  const most = Math.max(1, ...later.map((x) => x.extra));

  return (
    <>
      <Readout title={t("Closing on {date}", { date: longDate(chosen.date) })}>
        <Figure label={t("Extra cost")} value={chosen.extra} color="ink" />
        <Figure label={t("To close")} value={chosen.amount} />
        <Figure label={t("EMIs paid until then")} value={chosen.emis} />
      </Readout>
      <TickBars
        scrub={scrub}
        label={t("Extra cost")}
        valueText={`${longDate(chosen.date)}, ${money(chosen.extra)}`}
        bars={later.map((x, i) => ({ height: Math.max(0, x.extra) / most, color: i === scrub.at ? "ink" : "faint" }))}
        ends={[longDate(later[0].date), later.length > 1 ? longDate(later[later.length - 1].date) : ""]}
      />
    </>
  );
};

/** Principal owed after every instalment. */
export const BalanceChart = ({ form, calc }: { form: LoanForm; calc: CalculationResult }) => {
  const months = useMemo(() => spreadMonths(calc.n), [calc.n]);
  const scrub = useScrub(months.length, nearest(months, Math.max(1, calc.paidCount)));
  const month = months[scrub.at];
  const owed = principalAfter(form.loanAmt, calc.n, month);
  const title = t("Principal owed after month {n}", { n: month });
  const due = calc.paidCount + calc.nrUnpaidCount;

  return (
    <>
      <Readout title={title}>
        <Figure label={t("{paid} of {n}", { paid: month, n: calc.n })} value={owed} />
      </Readout>
      <TickBars
        scrub={scrub}
        label={t("How the loan goes down")}
        valueText={`${title}, ${money(owed)}`}
        bars={months.map((m) => ({
          height: principalAfter(form.loanAmt, calc.n, m) / Math.max(1, form.loanAmt),
          color: m <= calc.paidCount ? "ink" : m <= due ? "red" : "tick",
        }))}
        ends={["1", String(calc.n)]}
        now={{ at: due / calc.n, label: t("Now") }}
      />
    </>
  );
};

export const PenaltyChart = ({ rows }: { rows: NRRow[] }) => {
  const scrub = useScrub(rows.length, 0);
  const row = rows[scrub.at];
  const most = Math.max(1, ...rows.map((x) => x.penaltyAmount));
  const name = monthYear(row.monthIdx);
  return (
    <>
      <Readout title={name}>
        <Figure label={t("Penalty")} value={row.penaltyAmount} color="red" />
        <Figure label={t("Principal unpaid")} value={row.unpaidPrincipal} />
      </Readout>
      <TickBars
        scrub={scrub}
        height={90}
        label={t("Penalty for each month")}
        valueText={`${name}, ${money(row.penaltyAmount)}`}
        bars={rows.map((x) => ({ height: x.penaltyAmount / most, color: "red" }))}
        ends={[monthYear(rows[0].monthIdx), monthYear(rows[rows.length - 1].monthIdx)]}
      />
    </>
  );
};
