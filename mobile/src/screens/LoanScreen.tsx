import { View } from "react-native";
import { MIN_KEPT } from "../closing";
import { t } from "../i18n";
import { money, type RoundingMode } from "../loanEngine";
import type { Member, MemberLoan } from "../server/data";
import type { ServerState } from "../server/useServer";
import { Changes, PenaltyChoice } from "../ui/Changes";
import { Fields, NumberField, Problems, Section, Segmented, TextField } from "../ui/controls";
import { DateField } from "../ui/DateField";
import { Dial } from "../ui/Dial";
import { FromServer } from "../ui/FromServer";
import { MemberFinder } from "../ui/MemberFinder";
import { Spot } from "../ui/Tour";
import type { Loan } from "../useLoan";

export const LoanScreen = ({
  loan,
  server,
  onFill,
  onSignIn,
}: {
  loan: Loan;
  server: ServerState;
  onFill: (member: Member, loan: MemberLoan) => void;
  onSignIn: () => void;
}) => {
  const { form, update, problems } = loan;
  /** A loan from the server is complete. What someone wants to try comes first. */
  const closing = (
    <>
      <Section title={t("Closing")}>
        <Fields>
          <PenaltyChoice loan={loan} />
          <View style={{ width: "100%" }}><Dial value={form.asOfDate} onChange={(asOfDate) => update({ asOfDate })} /></View>
                      <DateField
              label={t("Closing date")}
              help={t("Turn the red handle to change the day, or pick any date here")}
              value={form.asOfDate}
              onChange={(asOfDate) => update({ asOfDate })}
            />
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
        </Fields>
      </Section>
      <Changes loan={loan} />
    </>
  );

  return (
    <>
      <MemberFinder server={server} form={form} onFill={onFill} onSignIn={onSignIn} />
      <Problems items={problems.map((x) => t(x))} />
      <FromServer form={form} onUndo={update} />

      {form.fromServer && closing}

      <Spot id="loan-figures">
      <Section title={t("The loan")}>
        <Fields>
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
        </Fields>
      </Section>
      </Spot>

      <Section title={t("Member")} note={t("Shown on the statement")}>
        <Fields>
                      <TextField
              wide
              label={t("Member name")}
              value={form.memberName}
              onChange={(memberName) => update({ memberName })}
            />
          <TextField label={t("Member number")} value={form.memberNo} onChange={(memberNo) => update({ memberNo })} />
          <TextField label={t("Loan number")} value={form.loanNo} onChange={(loanNo) => update({ loanNo })} />
        </Fields>
      </Section>

      {!form.fromServer && closing}

      <Section
        title={t("RD and shares")}
        note={t("RD is used first, then shares. {amount} stays in each", {
          amount: money(MIN_KEPT).replace(".00", ""),
        })}
      >
        <Fields>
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
                      <NumberField
              wide
              label={t("RD locked for other loans")}
              help={t("This part is not used")}
              value={form.rdLocked}
              onChange={(rdLocked) => update({ rdLocked })}
            />
        </Fields>
      </Section>

      <Section title={t("Society rules")} note={t("These are usually the same for every loan")}>
        <Fields>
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
        </Fields>
      </Section>
    </>
  );
};
