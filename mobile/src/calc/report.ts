import { APP_NAME } from "../about";
import { t } from "../i18n";
import { money } from "../loanEngine";
import { today } from "../loanForm";
import type { StatementSection } from "../statement";
import { fieldText, isShown, type Calc, type Worked } from "./kit";

const show = (value: number | string) => (typeof value === "number" ? money(value) : value);

/** What was entered and what came out, for the PDF and for copying. */
export const reportSections = (calc: Calc, { values, result }: Worked): StatementSection[] => {
  if (!result) return [];
  const entered = calc.sections
    .flatMap((s) => s.fields)
    .filter((f) => isShown(f, values))
    .flatMap((f) => {
      const value = fieldText(f, values[f.key]);
      return value === null ? [] : [{ label: t(f.label), value }];
    });
  return [
    { title: t("What was entered"), rows: entered },
    {
      title: t("Answer"),
      rows: [
        { label: result.label, value: show(result.value), strong: true },
        ...(result.note ? [{ label: result.note, value: "" }] : []),
      ],
    },
    ...result.groups.map((g) => ({
      title: g.title,
      rows: g.lines.map((l) => ({ label: l.note ? `${l.label} (${l.note})` : l.label, value: show(l.value), strong: l.strong })),
    })),
    ...(result.table
      ? [{ title: result.table.title, rows: [], head: result.table.head, table: result.table.rows.map((row) => row.map(show)) }]
      : []),
    ...(result.notes.length ? [{ title: t("Good to know"), rows: result.notes.map((label) => ({ label, value: "" })) }] : []),
  ];
};

/** The same without the long table. */
export const reportText = (calc: Calc, worked: Worked) =>
  [
    APP_NAME.toUpperCase(),
    t(calc.title),
    ...reportSections(calc, worked)
      .filter((s) => !s.table)
      .flatMap((s) => ["", s.title, ...s.rows.map((r) => (r.value ? `${r.label}: ${r.value}` : r.label))]),
    "",
    "Powered by Kova Studios",
  ].join("\n");

export const reportFileName = (calc: Calc) => `${calc.title.toLowerCase().replace(/[^a-z]+/g, "-")}-${today()}.pdf`;
