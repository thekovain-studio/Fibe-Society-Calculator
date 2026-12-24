import { View } from "react-native";
import { longDate, t } from "../i18n";
import { money } from "../loanEngine";
import { changedByHand, serverClosing, today, type LoanForm } from "../loanForm";
import { Card, TextButton } from "./controls";
import { Icon } from "./Icon";
import { T } from "./Text";

const LABELS: Partial<Record<keyof LoanForm, string>> = {
  memberName: "Member name",
  memberNo: "Member number",
  loanNo: "Loan number",
  loanAmt: "Loan amount",
  monthlyPrincipal: "Monthly principal",
  outstandingPrincipal: "Principal still owed",
  annualRate: "Interest rate",
  slot: "Payout slot",
  roundingMode: "Rounding",
  currentMonthMode: "Closing month",
  principalAdjustment: "Take off the principal",
  interestAdjustment: "Take off the interest",
  noPenalty: "Penalty",
  asOfDate: "Closing date",
  unpaidMonths: "Unpaid months",
  paidOverrides: "Part payments",
  rdBalance: "RD balance",
  rdLocked: "RD locked for other loans",
  shareBalance: "Share balance",
};

/** Such as "24 Dec 2026, 10:05", in the phone's own time. */
export const moment = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${longDate(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`)}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

const sameDay = (iso: string) => {
  const d = new Date(iso);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-") === today();
};

/** Says that the figures came from the server and when, whose closing amount is shown, and what was changed since. */
export const FromServer = ({ form, onUndo }: { form: LoanForm; onUndo: (figures: Partial<LoanForm>) => void }) => {
  if (!form.fromServer) return null;
  const changed = changedByHand(form).map((k) => t(LABELS[k] ?? k));
  const given = serverClosing(form);
  const reduced = form.noPenalty || form.principalAdjustment > 0 || form.interestAdjustment > 0;
  const { at, closing, figures } = form.fromServer;
  return (
    <Card style={{ flexDirection: "row", gap: 10, paddingVertical: 10 }}>
      <Icon name="server" />
      <View style={{ flex: 1 }}>
        <T size={13}>{t("From the society's server, {when}", { when: moment(at) })}</T>
        {closing && (
          <T size={12} color="muted">
            {given
              ? t(reduced ? "The desktop gives {amount} for {date}, before your changes" : "Closing amount as on the desktop, for {date}", { amount: money(given.amount), date: longDate(given.date) })
              : t("The closing amount is no longer the desktop's, because the loan was changed")}
          </T>
        )}
        {!sameDay(at) && (
          <T size={12} color="redText">
            {t("Not from today. Open the member again for today's figures")}
          </T>
        )}
        {changed.length > 0 && (
          <T size={12} color="muted">
            {t("Changed by hand: {names}", { names: changed.join(", ") })}
          </T>
        )}
        {changed.length > 0 && (
          <View style={{ alignItems: "flex-start" }}>
            <TextButton label={t("Go back to the server's figures")} onPress={() => onUndo(figures)} />
          </View>
        )}
      </View>
    </Card>
  );
};
