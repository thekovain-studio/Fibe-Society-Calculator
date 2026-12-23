import { MIN_KEPT } from "../closing";
import { t } from "../i18n";
import { money, type RoundingMode } from "../loanEngine";
import { DateField, NumberField, Problems, Section, Segmented, TextField } from "../ui/controls";
import { Dial } from "../ui/Dial";
import type { Loan } from "../useLoan";

export const LoanScreen = ({ loan }: { loan: Loan }) => {
  const { form, update, problems } = loan;
  return (
    <>
      <Problems items={problems} />

      <Section title={t("The loan")}>
        <div className="card fields two-up">
          <NumberField
            label={t("Loan amount")}
            help={t("The full amount sanctioned")}
            value={form.loanAmt}
            onChange={(loanAmt) => update({ loanAmt })}
          />
          <NumberField
            label={t("Monthly principal")}
            help={t("Part of the EMI, without interest")}
            value={form.monthlyPrincipal}
            onChange={(monthlyPrincipal) => update({ monthlyPrincipal })}
          />
          <NumberField
            label={t("Principal still owed")}
            help={t("From the latest ledger")}
            value={form.outstandingPrincipal}
            onChange={(outstandingPrincipal) => update({ outstandingPrincipal })}
          />
          <NumberField
            label={t("Interest rate")}
            unit="%"
            max={100}
            value={form.annualRate}
            onChange={(annualRate) => update({ annualRate })}
          />
        </div>
      </Section>

      <Section title={t("Member")} note={t("Shown on the statement")}>
        <div className="card fields two-up">
          <div className="wide">
            <TextField
              label={t("Member name")}
              value={form.memberName}
              onChange={(memberName) => update({ memberName })}
            />
          </div>
          <TextField label={t("Member number")} value={form.memberNo} onChange={(memberNo) => update({ memberNo })} />
          <TextField label={t("Loan number")} value={form.loanNo} onChange={(loanNo) => update({ loanNo })} />
        </div>
      </Section>

      <Section title={t("Closing")}>
        <div className="card fields two-up">
          <div className="wide">
            <Dial value={form.asOfDate} onChange={(asOfDate) => update({ asOfDate })} />
          </div>
          <div className="wide">
            <DateField
              label={t("Closing date")}
              help={t("Turn the red handle to change the day, or pick any date here")}
              value={form.asOfDate}
              onChange={(asOfDate) => update({ asOfDate })}
            />
          </div>
          <NumberField
            label={t("Take off the principal")}
            help={t("Such as an advance already paid")}
            value={form.principalAdjustment}
            onChange={(principalAdjustment) => update({ principalAdjustment })}
          />
          <NumberField
            label={t("Take off the interest")}
            value={form.interestAdjustment}
            onChange={(interestAdjustment) => update({ interestAdjustment })}
          />
        </div>
      </Section>

      <Section
        title={t("RD and shares")}
        note={t("RD is used first, then shares. {amount} stays in each", {
          amount: money(MIN_KEPT).replace(".00", ""),
        })}
      >
        <div className="card fields two-up">
          <NumberField
            label={t("RD balance")}
            value={form.rdBalance}
            onChange={(rdBalance) => update({ rdBalance })}
          />
          <NumberField
            label={t("Share balance")}
            value={form.shareBalance}
            onChange={(shareBalance) => update({ shareBalance })}
          />
          <div className="wide">
            <NumberField
              label={t("RD locked for other loans")}
              help={t("This part is not used")}
              value={form.rdLocked}
              onChange={(rdLocked) => update({ rdLocked })}
            />
          </div>
        </div>
      </Section>

      <Section title={t("Society rules")} note={t("These are usually the same for every loan")}>
        <div className="card fields">
          <Segmented<1 | 2>
            label={t("Payout slot")}
            help={t("Interest added for the gap before the first EMI")}
            value={form.slot}
            onChange={(slot) => update({ slot })}
            options={[
              { value: 1, label: t("Slot {n}", { n: 1 }), note: t("1 month") },
              { value: 2, label: t("Slot {n}", { n: 2 }), note: t("{n} months", { n: 2 }) },
            ]}
          />
          <Segmented<RoundingMode>
            label={t("Round to the rupee")}
            value={form.roundingMode}
            onChange={(roundingMode) => update({ roundingMode })}
            options={[
              { value: "NEAREST", label: t("Nearest") },
              { value: "FLOOR", label: t("Down") },
              { value: "CEIL", label: t("Up") },
            ]}
          />
        </div>
      </Section>
    </>
  );
};
