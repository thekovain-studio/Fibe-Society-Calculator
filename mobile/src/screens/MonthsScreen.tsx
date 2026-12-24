import { useState } from "react";
import { View } from "react-native";
import { PenaltyChart } from "../charts/LoanCharts";
import { monthName, monthYear, t } from "../i18n";
import { FIXED_POLICY, monthIndex, monthKeyFromIndex, type CurrentMonthMode, type NRRow } from "../loanEngine";
import { Changes, PenaltyChoice } from "../ui/Changes";
import { Card, Fields, Line, NumberField, Press, Problems, Round, Section, TextButton, Touch } from "../ui/controls";
import { DateField } from "../ui/DateField";
import { Icon } from "../ui/Icon";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import type { Loan } from "../useLoan";

const CURRENT_MONTH_CHOICES: Array<{ value: CurrentMonthMode; label: string; note: string }> = [
  { value: "AUTO", label: "Decide by the closing date", note: "Late fee only after day 15" },
  { value: "TIER_0", label: "No penalty", note: "Principal and interest only" },
  { value: "TIER_1", label: "Add the late fee", note: "0.25% of the unpaid principal" },
  { value: "EXCLUDE", label: "Leave this month out", note: "It is not counted as unpaid" },
];

/** Tap the missed months; everything else follows from that. */
export const MonthsScreen = ({ loan }: { loan: Loan }) => {
  const c = useColors();
  const { form, calc, update, toggleMonth, setPaid, problems } = loan;
  /** The server gives the penalty of all months together, so none is shown for each. */
  const own = loan.source !== "server";
  const closing = monthIndex(form.asOfDate);
  const closingYear = Math.floor(closing / 12);
  const [year, setYear] = useState(closingYear);
  const shownYear = Math.min(year, closingYear);
  const later = form.unpaidMonths.filter((key) => monthIndex(key) > closing).length;
  const fined = calc.activeNRRows.filter((row) => row.penaltyAmount > 0);

  return (
    <>
      <Problems
        items={[
          ...problems.map((x) => t(x)),
          ...(later ? [t("{n} chosen after the closing date, not counted", { n: later })] : []),
        ]}
      />

      <Spot id="months">
      <Section
        title={t("Tap the months not paid")}
        action={
          form.unpaidMonths.length > 0 ? (
            <TextButton label={t("Clear all")} onPress={() => update({ unpaidMonths: [], paidOverrides: {} })} />
          ) : undefined
        }
      >
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Round icon="back" label={t("Show {year}", { year: shownYear - 1 })} onPress={() => setYear(shownYear - 1)} />
            <T size={18} weight={600} aria-live="polite">
              {shownYear}
            </T>
            <Round
              icon="next"
              label={t("Show {year}", { year: shownYear + 1 })}
              disabled={shownYear >= closingYear}
              onPress={() => setYear(shownYear + 1)}
            />
          </View>
          <View style={{ gap: 6 }}>
            {[0, 4, 8].map((start) => (
              <View key={start} style={{ flexDirection: "row", gap: 6 }}>
                {[0, 1, 2, 3].map((i) => {
                  const index = shownYear * 12 + start + i;
                  const key = monthKeyFromIndex(index);
                  const chosen = form.unpaidMonths.includes(key);
                  const off = index > closing && !chosen;
                  return (
                    <Press
                      kind="tick"
                      key={key}
                      aria-selected={chosen}
                      aria-label={`${monthYear(index)}${chosen ? `, ${t("Not paid").toLowerCase()}` : ""}`}
                      disabled={off}
                      onPress={() => toggleMonth(key)}
                      style={{
                        flex: 1,
                        minHeight: 46,
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 14,
                        borderWidth: 2,
                        borderColor: chosen ? c.red : "transparent",
                        backgroundColor: c.raised,
                        boxShadow: off || chosen ? undefined : c.lift,
                        opacity: off ? 0.4 : 1,
                      }}
                    >
                      <T weight={chosen ? 600 : 500} color={chosen ? "redText" : "ink"}>
                        {monthName(start + i)}
                      </T>
                      {chosen && (
                        <T size={11} color="redText" center>
                          {t("Not paid")}
                        </T>
                      )}
                    </Press>
                  );
                })}
              </View>
            ))}
          </View>
          <DateField
            label={t("Closing date")}
            value={form.asOfDate}
            onChange={(asOfDate) => {
              update({ asOfDate });
              setYear(Number(asOfDate.slice(0, 4)));
            }}
          />
        </Card>
      </Section>
      </Spot>

      {form.unpaidMonths.includes(monthKeyFromIndex(closing)) && (
        <Section
          title={t("{month} is the closing month", { month: monthYear(closing) })}
          note={t("Choose how to treat it")}
        >
          <Card style={{ padding: 4 }}>
            <View role="radiogroup" aria-label={t("Closing month")}>
              {CURRENT_MONTH_CHOICES.map((choice) => {
                const chosen = form.currentMonthMode === choice.value;
                return (
                  <Touch
                    kind="tick"
                    key={choice.value}
                    role="radio"
                    aria-checked={chosen}
                    aria-label={`${t(choice.label)}, ${t(choice.note)}`}
                    onPress={() => update({ currentMonthMode: choice.value })}
                    style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingVertical: 6, paddingHorizontal: 12 }}
                  >
                    <View style={{ flex: 1 }}>
                      <T weight={chosen ? 600 : 400}>{t(choice.label)}</T>
                      <T size={12} color="muted">
                        {t(choice.note)}
                      </T>
                    </View>
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: chosen ? 0 : 1.5,
                        borderColor: c.faint,
                        backgroundColor: chosen ? c.strong : undefined,
                      }}
                    >
                      {chosen && <Icon name="check" size={14} color={c.onStrong} />}
                    </View>
                  </Touch>
                );
              })}
            </View>
          </Card>
        </Section>
      )}

      {own && fined.length > 1 && (
        <Section title={t("Penalty for each month")} note={t("Older months cost more")}>
          <Card>
            <PenaltyChart rows={fined} />
          </Card>
        </Section>
      )}

      {calc.nrRows.length > 0 && form.monthlyPrincipal > 0 && (
        <Section
          title={t(own ? "What each month adds" : "What the unpaid months add")}
          note={t(own ? "Open a month if part of it was already paid" : "Worked out by the desktop")}
        >
          {own && (
            <Card style={{ padding: 4 }}>
              {calc.nrRows.map((row) => (
                <MonthRow key={row.monthKey} row={row} onPaid={(v) => setPaid(row.monthKey, v)} />
              ))}
            </Card>
          )}
          <Card style={{ paddingVertical: 8 }}>
            <Line label={t("Principal")} value={<Money value={calc.nrPrincipal} />} />
            <Line label={t("Interest")} value={<Money value={calc.nrInterest} />} />
            <Line label={t("Penalty")} value={<Money value={calc.totalPenalty} />} />
            <Line
              strong
              label={t("{n} unpaid", { n: calc.nrUnpaidCount })}
              value={<Money value={calc.nrCombinedTotal} size={17} weight={600} />}
            />
          </Card>
          {(form.noPenalty || calc.totalPenalty > 0) && (
            <Fields>
              <PenaltyChoice loan={loan} />
            </Fields>
          )}
          <Changes loan={loan} />
        </Section>
      )}

      {own && <PenaltyRules />}
    </>
  );
};

export const PenaltyRules = () => (
  <Section title={t("How the penalty works")} note={t("Charged on the unpaid principal of that month")}>
    <Card style={{ paddingVertical: 8 }}>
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
    </Card>
  </Section>
);

const statusText = (row: NRRow): string => {
  if (row.unpaidPrincipal === 0) return t("Fully paid");
  if (row.tier === "TIER_2")
    return row.overdueMonths === 1 ? t("1 month late") : t("{n} months late", { n: row.overdueMonths });
  return t(row.tier === "TIER_1" ? "Late fee added" : "No penalty");
};

const MonthRow = ({ row, onPaid }: { row: NRRow; onPaid: (value: number) => void }) => {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Touch
        role="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingVertical: 6, paddingHorizontal: 12 }}
      >
        <View style={{ flex: 1 }}>
          <T>{monthYear(row.monthIdx)}</T>
          <T size={12} color="muted">
            {statusText(row)}
          </T>
        </View>
        <Money value={row.monthTotalPayable} weight={600} />
        <View style={open && { transform: [{ rotate: "180deg" }] }}>
          <Icon name="down" size={18} color={c.faint} />
        </View>
      </Touch>
      {open && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
          <Line label={t("Principal due")} value={<Money value={row.duePrincipal} />} />
          <Line label={t("Principal unpaid")} value={<Money value={row.unpaidPrincipal} />} />
          <Line label={t("Interest")} value={<Money value={row.normalInterest} />} />
          <Line label={t("Penalty")} value={<Money value={row.penaltyAmount} />} />
          <View style={{ flexDirection: "row", marginTop: 8 }}>
            <NumberField
              wide
              label={t("Principal already paid")}
              help={t("Lowers the penalty for this month")}
              max={row.duePrincipal}
              value={row.paidPrincipal}
              onChange={onPaid}
            />
          </View>
        </View>
      )}
    </View>
  );
};
