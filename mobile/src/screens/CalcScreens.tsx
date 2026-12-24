import { useState } from "react";
import { View } from "react-native";
import { CALCS } from "../calc";
import { isShown } from "../calc/kit";
import type { LoanRules, LoanType } from "../calc/rules";
import { usualRules } from "../calc/rules";
import type { Calcs } from "../calc/useCalcs";
import { CalcChart } from "../charts/CalcCharts";
import { t } from "../i18n";
import type { RoundingMode } from "../loanEngine";
import type { Actions, Screen } from "../LoanApp";
import { CalcField } from "../ui/CalcFields";
import { Button, Card, Fields, Help, Line, NumberField, Press, Problems, Section, Segmented } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { moment } from "../ui/FromServer";
import { Fresh } from "../ui/motion";
import { Table } from "../ui/Table";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import type { Loan } from "../useLoan";

const Entry = ({ icon, title, about, onPress }: { icon: IconName; title: string; about: string; onPress: () => void }) => {
  const c = useColors();
  return (
    <Press
      aria-label={`${t(title)}, ${t(about)}`}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 10, paddingVertical: 6 }}
    >
      <View
        style={{ width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.raised, boxShadow: c.lift }}
      >
        <Icon name={icon} />
      </View>
      <View style={{ flex: 1 }}>
        <T weight={600}>{t(title)}</T>
        <T size={12} color="muted">
          {t(about)}
        </T>
      </View>
      <Icon name="next" color={c.muted} />
    </Press>
  );
};

/** One way in to every calculation. */
export const CalcsScreen = ({ go }: { go: (screen: Screen) => void }) => (
  <>
    <Spot id="calcs" style={{ gap: 12 }}>
    {(["Loans", "Deposits", "Members"] as const).map((group) => (
      <Section key={group} title={t(group)}>
        <Card style={{ padding: 4 }}>
          {group === "Loans" && (
            <Entry icon="loan" title="Loan closure" about="The amount to close a loan" onPress={() => go("closure")} />
          )}
          {CALCS.filter((x) => x.group === group).map((x) => (
            <Entry key={x.id} icon={x.icon} title={x.title} about={x.about} onPress={() => go(x.id)} />
          ))}
        </Card>
      </Section>
    ))}
    </Spot>
    <Section title={t("Society rates")} note={t("Used by every calculator here")}>
      <View style={{ flexDirection: "row" }}>
        <Button icon="settings" label={t("See or change the rates")} onPress={() => go("rates")} />
      </View>
    </Section>
  </>
);

/** Draws whichever calculator is open: what to enter, the answer, and how it was worked out. */
export const CalcScreen = ({
  calcs,
  loan,
  actions,
  onAnswerAt,
}: {
  calcs: Calcs;
  loan: Loan;
  actions: Actions;
  /** Where the answer starts, to scroll to it. */
  onAnswerAt: (y: number) => void;
}) => {
  const { calc, worked, edit } = calcs;
  if (!calc || !worked) return null;
  const { values, missing, problem, result } = worked;
  const { fromLoan } = calc;

  return (
    <>
      {fromLoan && loan.ready && (
        <View style={{ flexDirection: "row" }}>
          <Button icon="loan" label={t("Use the loan being closed")} onPress={() => {
              if (loan.form.fromServer && !calcs.lend(calc.id)) return;
              edit(calc.id, fromLoan(loan.form, loan));
            }} />
        </View>
      )}
      {calc.sections.map((s) => (
        <Section key={s.title} title={t(s.title)} note={s.note && t(s.note)}>
          <Fields>
            {s.fields
              .filter((f) => isShown(f, values))
              .map((f) => (
                <CalcField key={f.key} field={f} values={values} onChange={(value) => edit(calc.id, { [f.key]: value })} />
              ))}
          </Fields>
        </Section>
      ))}

      <View onLayout={(e) => onAnswerAt(e.nativeEvent.layout.y)} style={{ marginTop: 12, gap: 12 }}>
        {problem && <Problems items={[problem]} />}
        {!result && !problem && (
          <Card style={{ alignItems: "center", gap: 4, paddingVertical: 20 }}>
            <T color="muted" center>
              {t("To see the answer, enter:")}
            </T>
            {missing.map((item) => (
              <T key={item} weight={600} center>
                {t(item)}
              </T>
            ))}
          </Card>
        )}
        {result && (
          <Card style={{ alignItems: "center", paddingVertical: 16 }}>
            <T color="muted" center>
              {result.label}
            </T>
            {typeof result.value === "number" ? (
              <Fresh value={result.value}>
                <Money testID="calc-answer" aria-live="polite" value={result.value} size={38} weight={600} />
              </Fresh>
            ) : (
              <T testID="calc-answer" size={38} weight={600} color={result.alert ? "redText" : "ink"}>
                {result.value}
              </T>
            )}
            {result.note && (
              <T color={result.alert ? "redText" : "muted"} weight={result.alert ? 600 : 400} center>
                {result.note}
              </T>
            )}
          </Card>
        )}
      </View>

      {result && (
        <>
          <Notes items={result.notes} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button kind="main" icon="share" label={t(actions.sharing ? "Making PDF" : "Share PDF")} onPress={actions.shareCalc} />
            <Button icon={actions.copied ? "check" : "copy"} label={t(actions.copied ? "Copied" : "Copy")} onPress={actions.copyCalc} />
          </View>
          {result.charts.map((chart) => (
            <CalcChart key={chart.title} chart={chart} />
          ))}
          {result.groups.map((g) => (
            <Section key={g.title} title={g.title}>
              <Card style={{ paddingVertical: 8 }}>
                {g.lines.map((l) => (
                  <Line
                    key={l.label + (l.note ?? "")}
                    label={l.label}
                    note={l.note}
                    strong={l.strong}
                    value={typeof l.value === "number" ? <Money value={l.value} weight={l.strong ? 600 : 500} /> : l.value}
                  />
                ))}
              </Card>
            </Section>
          ))}
          {result.table && (
            <Section title={result.table.title}>
              <Card>
                <Table head={result.table.head} rows={result.table.rows} />
              </Card>
            </Section>
          )}
        </>
      )}
      {calcs.typed[calc.id] && (
        <View style={{ flexDirection: "row", marginTop: 12 }}>
          <Button label={t("Clear this calculator")} onPress={actions.clearCalc} />
        </View>
      )}
    </>
  );
};

const Notes = ({ items }: { items: string[] }) =>
  items.length ? (
    <Card style={{ gap: 6, paddingVertical: 12 }}>
      {items.map((x) => (
        <T key={x} size={13} color="muted">
          {x}
        </T>
      ))}
    </Card>
  ) : null;

/** The society's rates and limits. Every calculator uses them at once. */
export const RatesScreen = ({
  calcs,
  onReset,
  from,
  onUpdate,
  problem,
}: {
  calcs: Calcs;
  onReset: () => void;
  /** When these rates were read from the society's server, if they were. */
  from: string | null;
  /** Reads them again. Only for someone who is signed in. */
  onUpdate?: () => void;
  problem: string;
}) => {
  const { rules, setRules } = calcs;
  const [type, setType] = useState<LoanType>("RLN");
  const loan = rules.loans[type];
  const setLoan = (patch: Partial<LoanRules>) =>
    setRules((r) => ({ ...r, loans: { ...r.loans, [type]: { ...r.loans[type], ...patch } } }));
  const set = <K extends "slot" | "eligibility" | "rd" | "againstRd">(key: K, patch: Partial<Calcs["rules"][K]>) =>
    setRules((r) => ({ ...r, [key]: { ...r[key], ...patch } }));
  const year = t("% a year");

  return (
    <>
      <T color="muted" style={{ paddingHorizontal: 4 }}>
        {from
          ? t("From the society's server, {when}. The savings interest is not included, so check it", { when: moment(from) })
          : t("These start with the main loan system's usual figures. Check them against your society's rules")}
      </T>
      {onUpdate && (
        <View style={{ flexDirection: "row" }}>
          <Button icon="renew" label={t("Get the rates from the server")} onPress={onUpdate} />
        </View>
      )}
      <Problems items={problem ? [t(problem)] : []} />
      <Section title={t("Loans")}>
        <Fields>
          <Segmented<LoanType>
            label={t("Loan type")}
            value={type}
            onChange={setType}
            options={[
              { value: "RLN", label: t("Regular") },
              { value: "ALN", label: t("Emergency") },
              { value: "ELN", label: t("Against RD") },
            ]}
          />
          {/* A new key for each type, so a half-typed number never moves to another type. */}
          <View key={type} style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 14 }}>
            <NumberField label={t("Interest rate")} after={year} max={36} value={loan.rate} onChange={(rate) => setLoan({ rate })} />
            <NumberField label={t("Largest loan")} value={loan.maxAmount} onChange={(maxAmount) => setLoan({ maxAmount })} />
            <NumberField
              whole
              label={t("Most instalments")}
              after={t("months")}
              max={600}
              value={loan.maxMonths}
              onChange={(maxMonths) => setLoan({ maxMonths })}
            />
            <NumberField
              whole
              label={t("On time until day")}
              after=""
              max={31}
              value={loan.graceDay}
              onChange={(graceDay) => setLoan({ graceDay })}
            />
            <NumberField label={t("Late fee, same month")} after="%" max={100} value={loan.lateFee} onChange={(lateFee) => setLoan({ lateFee })} />
            <NumberField
              label={t("Penalty after that")}
              after={year}
              max={100}
              value={loan.penaltyRate}
              onChange={(penaltyRate) => setLoan({ penaltyRate })}
            />
          </View>
          <Help>{t("Loan closure keeps its own penalty rules")}</Help>
        </Fields>
      </Section>

      <Section title={t("Payout slot")} note={t("Slot 1 runs from one month into the next. Every other day is slot 2")}>
        <Fields>
          <NumberField
            whole
            label={t("Slot 1 starts on day")}
            after=""
            max={31}
            value={rules.slot.startDay}
            onChange={(startDay) => set("slot", { startDay })}
          />
          <NumberField whole label={t("Slot 1 ends on day")} after="" max={31} value={rules.slot.endDay} onChange={(endDay) => set("slot", { endDay })} />
          <Segmented<RoundingMode>
            label={t("Round to the rupee")}
            help={t("For the interest in each EMI")}
            value={rules.rounding}
            onChange={(rounding) => setRules((r) => ({ ...r, rounding }))}
            options={[
              { value: "NEAREST", label: t("Nearest") },
              { value: "FLOOR", label: t("Down") },
              { value: "CEIL", label: t("Up") },
            ]}
          />
        </Fields>
      </Section>

      <Section title={t("Loan eligibility")}>
        <Fields>
          <NumberField
            wide
            label={t("Limit for all loans together")}
            value={rules.eligibility.limit}
            onChange={(limit) => set("eligibility", { limit })}
          />
          <NumberField
            label={t("RD needed")}
            help={t("Of all loans together")}
            after="%"
            max={100}
            value={rules.eligibility.rdPercent}
            onChange={(rdPercent) => set("eligibility", { rdPercent })}
          />
          <NumberField
            label={t("Shares needed")}
            help={t("Of all loans together")}
            after="%"
            max={100}
            value={rules.eligibility.sharePercent}
            onChange={(sharePercent) => set("eligibility", { sharePercent })}
          />
          <Segmented<"DEDUCT" | "BLOCK" | "IGNORE">
            label={t("If RD or shares are too low")}
            value={rules.eligibility.shortfall}
            onChange={(shortfall) => set("eligibility", { shortfall })}
            options={[
              { value: "DEDUCT", label: t("Hold back") },
              { value: "BLOCK", label: t("No loan") },
              { value: "IGNORE", label: t("Allow") },
            ]}
          />
        </Fields>
      </Section>

      <Section title={t("Deposits")}>
        <Fields>
          <NumberField label={t("RD interest")} after={year} max={50} value={rules.rd.rate} onChange={(rate) => set("rd", { rate })} />
          <NumberField
            label={t("Savings interest")}
            after={year}
            max={50}
            value={rules.savingsRate}
            onChange={(savingsRate) => setRules((r) => ({ ...r, savingsRate }))}
          />
          <NumberField
            wide
            label={t("RD that must stay")}
            help={t("For a loan against RD")}
            value={rules.rd.minBalance}
            onChange={(minBalance) => set("rd", { minBalance })}
          />
          <NumberField
            label={t("Loan against RD")}
            help={t("Of the RD balance")}
            after="%"
            max={100}
            value={rules.againstRd.percent}
            onChange={(percent) => set("againstRd", { percent })}
          />
          <NumberField label={t("Largest loan against RD")} value={rules.againstRd.ceiling} onChange={(ceiling) => set("againstRd", { ceiling })} />
        </Fields>
      </Section>

      {JSON.stringify(rules) !== JSON.stringify(usualRules()) && (
        <View style={{ flexDirection: "row", marginTop: 12 }}>
          <Button label={t("Go back to the usual rates")} onPress={onReset} />
        </View>
      )}
    </>
  );
};
