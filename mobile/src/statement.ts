import { APP_NAME } from "./about";
import { MIN_KEPT, type Evaluation } from "./closing";
import { longDate, monthYear, t } from "./i18n";
import { money } from "./loanEngine";
import type { LoanForm } from "./loanForm";

export interface StatementRow {
  label: string;
  value: string;
  strong?: boolean;
}
export interface StatementSection {
  title: string;
  rows: StatementRow[];
  /** A table with these column names, instead of the rows. */
  head?: string[];
  table?: string[][];
}

/** The statement for sharing, in the language the app is showing. */
export const statementSections = (
  form: LoanForm,
  { calc, penaltyRemoved, adjustment, hasBalances, source }: Evaluation
): StatementSection[] => {
  const amount = (label: string, value: number, strong = false) => ({ label: t(label), value: money(value), strong });
  const member = [
    { label: t("Member name"), value: form.memberName },
    { label: t("Member number"), value: form.memberNo },
    { label: t("Loan number"), value: form.loanNo },
    { label: t("Closing date"), value: longDate(form.asOfDate) },
  ].filter((row) => row.value);

  const sections: StatementSection[] = [
    { title: t("Member"), rows: member },
    {
      title: t("The loan"),
      rows: [
        amount("Loan amount", form.loanAmt),
        amount("Monthly principal", form.monthlyPrincipal),
        { label: t("Interest rate"), value: `${form.annualRate}%` },
        amount("Monthly EMI", calc.constantEMI),
        { label: t("Instalments paid"), value: t("{paid} of {n}", { paid: calc.paidCount, n: calc.n }) },
      ],
    },
  ];
  if (calc.activeNRRows.length)
    sections.push({
      title: t("Unpaid months"),
      // The server gives the penalty of all months together, not for each.
      rows: [
        ...calc.activeNRRows.map((row) =>
          source === "server"
            ? { label: `${monthYear(row.monthIdx)} (${t("Principal")})`, value: money(row.unpaidPrincipal) }
            : {
                label: `${monthYear(row.monthIdx)} (${t("Penalty")} ${money(row.penaltyAmount)})`,
                value: money(row.monthTotalPayable),
              }
        ),
        ...(source === "server" ? [amount("Interest", calc.nrInterest), amount("Penalty", calc.totalPenalty)] : []),
        amount("Total", calc.nrCombinedTotal),
      ],
    });
  const taken = form.principalAdjustment + form.interestAdjustment;
  sections.push({
    title: t("Final amount"),
    rows: [
      amount("Principal still owed", calc.grossClosurePrincipal),
      amount(calc.totalPenalty > 0 ? "Interest and penalty" : "Interest", calc.grossInterestPayable),
      ...(penaltyRemoved > 0 ? [amount("Penalty not charged", penaltyRemoved)] : []),
      ...(taken > 0
        ? [
            amount("Principal after deductions", calc.netClosurePrincipal),
            amount("Interest after deductions", calc.netClosureInterest),
          ]
        : []),
      amount("Amount to close", calc.finalClosureAmount, true),
      ...(source === "phone" ? [] : [{ label: t("Closing amount from"), value: t("The society's server") }]),
    ],
  });
  if (hasBalances)
    sections.push({
      title: t("RD and shares"),
      rows: [
        amount("Used from RD", adjustment.fromRd),
        amount("Used from shares", adjustment.fromShare),
        amount("Member pays", adjustment.payable, true),
      ],
    });
  return sections;
};

/** A safe file name that says whose statement it is. */
export const statementFileName = (form: LoanForm) =>
  `loan-closure-${[form.loanNo || form.memberNo, form.asOfDate]
    .map((x) => x.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, ""))
    .filter(Boolean)
    .join("-")}.pdf`;

/** The office wording, always in English. */
export const statementText = (
  form: LoanForm,
  { calc, penaltyRemoved, adjustment, hasBalances, source }: Evaluation
): string =>
  [
    APP_NAME.toUpperCase(),
    "LOAN AUTO-CLOSURE STATEMENT",
    ...(form.memberName ? [`Member Name: ${form.memberName}`] : []),
    ...(form.memberNo ? [`Member No: ${form.memberNo}`] : []),
    ...(form.loanNo ? [`Loan No: ${form.loanNo}`] : []),
    `Closing date: ${longDate(form.asOfDate, "en")}`,
    "----------------------------------------",
    `Loan Amount: ${money(form.loanAmt)}`,
    `Monthly Principal: ${money(form.monthlyPrincipal)}`,
    `Outstanding Principal: ${money(form.outstandingPrincipal)}`,
    `Monthly Interest (intt_amount): ${money(calc.monthlyInterest)}`,
    `Constant EMI: ${money(calc.constantEMI)}`,
    `Duration: ${calc.n} months (${calc.paidCount} paid / ${calc.futureCount} future)`,
    "",
    "NR INSTALLMENTS",
    ...(calc.activeNRRows.length > 0
      ? calc.activeNRRows.map(
          (row) =>
            `${row.label}: Unpaid ${money(row.unpaidPrincipal)}${
              source === "server"
                ? ""
                : ` | Interest ${money(row.normalInterest)} | Penalty ${money(row.penaltyAmount)} | Total ${money(row.monthTotalPayable)}`
            }`
        )
      : ["No active NR installments"]),
    `NR Principal: ${money(calc.nrPrincipal)}`,
    `NR Normal Interest: ${money(calc.nrInterest)}`,
    `NR Penalty: ${money(calc.totalPenalty)}`,
    ...(penaltyRemoved > 0 ? [`Penalty not charged: ${money(penaltyRemoved)}`] : []),
    `NR Combined Total: ${money(calc.nrCombinedTotal)}`,
    "",
    "SETTLEMENT",
    `Gross Closure Principal: ${money(calc.grossClosurePrincipal)}`,
    `Gross Closure Interest: ${money(calc.grossInterestPayable)}`,
    `Principal Adjustment: ${money(form.principalAdjustment)}`,
    `Interest Adjustment: ${money(form.interestAdjustment)}`,
    `Net Closure Principal: ${money(calc.netClosurePrincipal)}`,
    `Net Closure Interest: ${money(calc.netClosureInterest)}`,
    `FINAL CLOSURE AMOUNT: ${money(calc.finalClosureAmount)}`,
    `Interest Saved: ${money(calc.interestSaved)}`,
    ...(source === "phone" ? [] : ["Closing amount from the society's server"]),
    ...(hasBalances
      ? [
          "",
          `RD AND SHARE ADJUSTMENT (${money(MIN_KEPT)} kept in each)`,
          `From RD: ${money(adjustment.fromRd)}`,
          `From Shares: ${money(adjustment.fromShare)}`,
          `PAYABLE BY MEMBER: ${money(adjustment.payable)}`,
        ]
      : []),
    "",
    "Powered by Kova Studios",
  ].join("\n");
