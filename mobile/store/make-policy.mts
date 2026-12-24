// Makes the privacy policy web page from the same text the app shows: npm run policy
import { writeFileSync } from "node:fs";
import { APP_NAME, CONTACT_EMAIL, PUBLISHER } from "../src/about.ts";
import { privacyPolicy } from "../src/policy.ts";

const who = { app: APP_NAME, publisher: PUBLISHER, email: CONTACT_EMAIL || "[ADD CONTACT EMAIL]" };
const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const part = (lang: "en" | "hi") => {
  const p = privacyPolicy(lang, who);
  return `<article lang="${lang}" id="${lang}">
<h1>${safe(APP_NAME)}: ${safe(p.title.toLowerCase())}</h1>
<p class="date">${safe(p.updated)}</p>
${p.sections.map((s) => `<h2>${safe(s.title)}</h2>\n${s.body.map((b) => `<p>${safe(b)}</p>`).join("\n")}`).join("\n")}
</article>`;
};

writeFileSync(
  new URL("../../Society Desk - Play Store/privacy-policy.html", import.meta.url),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(APP_NAME)}: privacy policy</title>
<style>
:root { color-scheme: light dark; --page: #ececee; --ink: #0e0e10; --muted: #5f5f68; --line: #d5d5da; }
@media (prefers-color-scheme: dark) { :root { --page: #111113; --ink: #f4f4f6; --muted: #a5a5ae; --line: #333338; } }
body { margin: 0 auto; max-width: 640px; padding: 40px 20px 80px; background: var(--page); color: var(--ink); font: 16px/1.6 Inter, system-ui, sans-serif; }
h1 { margin: 24px 0 4px; font-size: 28px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 600; text-wrap: balance; }
h2 { margin: 28px 0 4px; font-size: 17px; font-weight: 600; }
p { margin: 0 0 8px; }
.date { color: var(--muted); }
a { color: inherit; }
article + article { margin-top: 56px; padding-top: 32px; border-top: 1px solid var(--line); }
</style>
</head>
<body>
<nav><a href="#en">English</a> &nbsp; <a href="#hi" lang="hi">हिन्दी</a></nav>
${part("en")}
${part("hi")}
</body>
</html>
`
);
console.log(CONTACT_EMAIL ? "Made privacy-policy.html" : "Made privacy-policy.html. Set CONTACT_EMAIL in src/about.ts before putting it online");
