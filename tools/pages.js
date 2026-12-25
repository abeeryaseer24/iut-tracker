// Turns PRIVACY.md and TERMS.md into the pages the site serves. Run `npm run pages` after changing either; a test checks it was done.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PAGES = [['PRIVACY.md', 'privacy.html', 'What the IUT Academic Tracker stores, where it is kept and how to delete it.'], ['TERMS.md', 'terms.html', 'The terms for using the IUT Academic Tracker, a free student project.']];
const LOCAL = { 'PRIVACY.md': 'privacy.html', 'TERMS.md': 'terms.html' };
const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => safe(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, to) => `<a href="${LOCAL[to] || to}">${t}</a>`).replace(/\((https:\/\/[^\s)]+)\)/g, '(<a href="$1">$1</a>)');

export function page(md, file, about) {
  const blocks = md.replace(/\r/g, '').trim().split(/\n{2,}/), title = blocks.shift().replace(/^# /, '');
  const body = blocks.map(b => b.startsWith('## ') ? `<h2>${inline(b.slice(3))}</h2>` : b.startsWith('- ') ? `<ul>\n${b.split('\n').map(l => `<li>${inline(l.slice(2))}</li>`).join('\n')}\n</ul>` : `<p>${inline(b)}</p>`).join('\n');
  const other = file === 'privacy.html' ? '<a href="terms.html">Terms and conditions</a>' : '<a href="privacy.html">Privacy policy</a>';
  return `<!doctype html>
<html lang="en" data-dept="IUT">
<!-- Made from ${PAGES.find(p => p[1] === file)[0]} by tools/pages.js. Change that file, not this one. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title} | IUT Academic Tracker</title>
<meta name="description" content="${about}">
<link rel="canonical" href="https://iut-tracker.web.app/${file}">
<meta name="theme-color" content="#004b49">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="icon" href="icons/32.png" sizes="32x32">
<link rel="preload" href="fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<script src="src/theme.js"></script>
<link rel="stylesheet" href="style.css">
</head>
<body>
<main class="wrap legal">
<p><a href="./">Back to the tracker</a></p>
<h1>${title}</h1>
${body}
<p>${other}</p>
</main>
</body>
</html>
`;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const [md, file, about] of PAGES) writeFileSync(file, page(readFileSync(md, 'utf8'), file, about));
