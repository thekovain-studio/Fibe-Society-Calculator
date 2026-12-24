import type { StatementSection } from "./statement";

const safe = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const row = (tag: string, cells: string[] = []) =>
  `<tr>${cells.map((cell) => `<${tag}>${safe(cell)}</${tag}>`).join("")}</tr>`;
const grid = ({ head, table = [] }: StatementSection) =>
  `<thead>${row("th", head)}</thead>${table.map((cells) => row("td", cells)).join("")}`;

/** The statement as a printable page. Everything the user typed is escaped. */
export const statementHtml = (title: string, sections: StatementSection[], footer: string) => `<!doctype html>
<html><head><meta charset="utf-8"><title>${safe(title)}</title><style>
@page { size: A4; margin: 18mm; }
body { margin: 0; font: 12px/1.5 Inter, Roboto, "Noto Sans Devanagari", sans-serif; color: #0e0e10; }
h1 { margin: 0 0 20px; font-size: 22px; font-weight: 600; }
section { margin-bottom: 18px; break-inside: avoid-page; }
section.long { break-inside: auto; }
h2 { margin: 0 0 6px; padding-bottom: 5px; border-bottom: 1px solid #0e0e10; font-size: 13px; font-weight: 600; }
table { width: 100%; border-collapse: collapse; }
tr { break-inside: avoid; }
td { padding: 2.5px 0; vertical-align: top; color: #4c4c52; }
th { padding: 2.5px 0; text-align: right; font-weight: 600; }
th:first-child { text-align: left; }
td + td { padding-left: 16px; text-align: right; color: #0e0e10; font-variant-numeric: tabular-nums; }
.strong td { padding-top: 7px; font-size: 15px; font-weight: 600; color: #0e0e10; }
footer { margin-top: 24px; font-size: 10px; color: #626268; }
</style></head><body><h1>${safe(title)}</h1>${sections
  .map(
    (section) =>
      `<section${section.table ? ' class="long"' : ""}><h2>${safe(section.title)}</h2><table>${section.table ? grid(section) : ""}${section.rows
        .map(
          (row) =>
            `<tr${row.strong ? ' class="strong"' : ""}><td>${safe(row.label)}</td><td>${safe(row.value)}</td></tr>`
        )
        .join("")}</table></section>`
  )
  .join("")}<footer>${safe(footer)}</footer></body></html>`;
