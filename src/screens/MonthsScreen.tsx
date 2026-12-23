import { useState } from "react";
import { monthName, monthYear, t } from "../i18n";
import {
  FIXED_POLICY,
  monthIndex,
  monthKeyFromIndex,
  type CurrentMonthMode,
  type NRRow,
} from "../loanEngine";
import { Icon } from "../ui/Icon";
import { DateField, Line, Money, NumberField, Problems, Section } from "../ui/controls";
import type { Loan } from "../useLoan";

const CURRENT_MONTH_CHOICES: Array<{ value: CurrentMonthMode; label: string; note: string }> = [
  {
    value: "AUTO",
    label: "Decide by the closing date",
    note: "Late fee only after day 15",
  },
  { value: "TIER_0", label: "No penalty", note: "Principal and interest only" },
  {
    value: "TIER_1",
    label: "Add the late fee",
    note: "0.25% of the unpaid principal",
  },
  { value: "EXCLUDE", label: "Leave this month out", note: "It is not counted as unpaid" },
];

/** Tap the missed months; everything else follows from that. */
export const MonthsScreen = ({ loan }: { loan: Loan }) => {
  const { form, calc, update, toggleMonth, setPaid, problems } = loan;
  const closing = monthIndex(form.asOfDate);
  const closingKey = monthKeyFromIndex(closing);
  const [year, setYear] = useState(Math.floor(closing / 12));
  const closingYear = Math.floor(closing / 12);
  const shownYear = Math.min(year, closingYear);
  const later = form.unpaidMonths.filter((key) => monthIndex(key) > closing).length;

  return (
    <>
      <Problems
        items={
          later
            ? [...problems, t("{n} chosen after the closing date, not counted", { n: later })]
            : problems
        }
      />

      <Section
        title={t("Tap the months not paid")}
        action={
          form.unpaidMonths.length > 0 ? (
            <button
              type="button"
              className="text-button"
              onClick={() => update({ unpaidMonths: [], paidOverrides: {} })}
            >
              {t("Clear all")}
            </button>
          ) : undefined
        }
      >
        <div className="card">
          <div className="year">
            <button
              type="button"
              className="round press"
              aria-label={t("Show {year}", { year: shownYear - 1 })}
              onClick={() => setYear(shownYear - 1)}
            >
              <Icon name="back" size={18} />
            </button>
            <span aria-live="polite">{shownYear}</span>
            <button
              type="button"
              className="round press"
              aria-label={t("Show {year}", { year: shownYear + 1 })}
              disabled={shownYear >= closingYear}
              onClick={() => setYear(shownYear + 1)}
            >
              <Icon name="next" size={18} />
            </button>
          </div>
          <div className="months">
            {Array.from({ length: 12 }, (_, i) => {
              const name = monthName(i);
              const index = shownYear * 12 + i;
              const key = monthKeyFromIndex(index);
              const chosen = form.unpaidMonths.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  className="month press"
                  aria-pressed={chosen}
                  aria-label={`${name} ${shownYear}${chosen ? `, ${t("Not paid").toLowerCase()}` : ""}`}
                  disabled={index > closing && !chosen}
                  onClick={() => toggleMonth(key)}
                >
                  {name}
                  {chosen && <small>{t("Not paid")}</small>}
                </button>
              );
            })}
          </div>
          <DateField
            label={t("Closing date")}
            value={form.asOfDate}
            onChange={(asOfDate) => {
              update({ asOfDate });
              setYear(Number(asOfDate.slice(0, 4)));
            }}
          />
        </div>
      </Section>

      {form.unpaidMonths.includes(closingKey) && (
        <Section title={t("{month} is the closing month", { month: monthYear(closing) })} note={t("Choose how to treat it")}>
          <div className="card rows" role="radiogroup" aria-label={t("Closing month")}>
            {CURRENT_MONTH_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={form.currentMonthMode === choice.value}
                className="row choice"
                onClick={() => update({ currentMonthMode: choice.value })}
              >
                <span className="row-text">
                  {t(choice.label)}
                  <small>{t(choice.note)}</small>
                </span>
                <span className="tick">
                  <Icon name="check" size={14} />
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {calc.nrRows.length > 0 && form.monthlyPrincipal > 0 && (
        <Section title={t("What each month adds")} note={t("Open a month if part of it was already paid")}>
          <div className="card rows">
            {calc.nrRows.map((row) => (
              <MonthRow key={row.monthKey} row={row} onPaid={(v) => setPaid(row.monthKey, v)} />
            ))}
          </div>
          <div className="card lines">
            <Line label={t("Principal")} value={<Money value={calc.nrPrincipal} />} />
            <Line label={t("Interest")} value={<Money value={calc.nrInterest} />} />
            <Line label={t("Penalty")} value={<Money value={calc.totalPenalty} />} />
            <Line
              strong
              label={t("{n} unpaid", { n: calc.nrUnpaidCount })}
              value={<Money value={calc.nrCombinedTotal} />}
            />
          </div>
        </Section>
      )}

      <PenaltyRules />
    </>
  );
};

export const PenaltyRules = () => (
  <Section title={t("How the penalty works")} note={t("Charged on the unpaid principal of that month")}>
    <div className="card lines">
      <Line label={t("Closing month, day 1 to 15")} value={t("None")} />
      <Line
        label={t("Closing month, after day 15")}
        note={t("Charged once")}
        value={`${FIXED_POLICY.tier1RatePercent}%`}
      />
      <Line
        label={t("Every earlier month")}
        note={t("For each month it is late, not compounded")}
        value={`${FIXED_POLICY.tier2RatePercentMonthly}%`}
      />
    </div>
  </Section>
);

const statusText = (row: NRRow): string => {
  if (row.unpaidPrincipal === 0) return t("Fully paid");
  if (row.tier === "TIER_2")
    return row.overdueMonths === 1 ? t("1 month late") : t("{n} months late", { n: row.overdueMonths });
  return t(row.tier === "TIER_1" ? "Late fee added" : "No penalty");
};

const MonthRow = ({ row, onPaid }: { row: NRRow; onPaid: (value: number) => void }) => {
  const [open, setOpen] = useState(false);
  const panel = `month-${row.monthKey}`;
  return (
    <div className="month-row">
      <button
        type="button"
        className="row"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
      >
        <span className="row-text">
          {monthYear(row.monthIdx)}
          <small>{statusText(row)}</small>
        </span>
        <span className="row-value">
          <Money value={row.monthTotalPayable} />
        </span>
        <Icon name="down" size={18} />
      </button>
      {open && (
        <div className="month-detail" id={panel}>
          <Line label={t("Principal due")} value={<Money value={row.duePrincipal} />} />
          <Line label={t("Principal unpaid")} value={<Money value={row.unpaidPrincipal} />} />
          <Line label={t("Interest")} value={<Money value={row.normalInterest} />} />
          <Line label={t("Penalty")} value={<Money value={row.penaltyAmount} />} />
          <NumberField
            label={t("Principal already paid")}
            help={t("Lowers the penalty for this month")}
            max={row.duePrincipal}
            value={row.paidPrincipal}
            onChange={onPaid}
          />
        </div>
      )}
    </div>
  );
};
