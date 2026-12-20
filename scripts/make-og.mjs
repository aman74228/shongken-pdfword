// Makes the pictures shown when a page is shared (Open Graph, 1200×630), with Playwright.
// Flat brand colours and the site font, no stock art. Output is committed in public/og/.
// Usage: node scripts/make-og.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const font = readFileSync('src/brand/fonts/SchibstedGrotesk-latin.woff2').toString('base64');
const T = { word: ['#DCE8FF', '#1f4fc7'], pdf: ['#FFE1DB', '#a8321d'], lav: ['#E9E0FF', '#3b2470'] };
const pages = [
  { name: 'default', title: 'Word to PDF,<br>and back.', sub: 'Free. Your file never leaves your device.', chips: [['DOCX', 'word'], ['PDF', 'pdf']] },
  { name: 'word-to-pdf', title: 'Word to PDF', sub: 'Free, in your browser. Nothing is uploaded.', chips: [['DOCX', 'word'], ['PDF', 'pdf']] },
  { name: 'pdf-to-word', title: 'PDF to Word', sub: 'Editable paragraphs, headings and tables.', chips: [['PDF', 'pdf'], ['DOCX', 'word']] },
  { name: 'merge-pdf', title: 'Merge PDF', sub: 'Join PDFs in the order you choose.', chips: [['PDF + PDF', 'pdf'], ['PDF', 'pdf']] },
  { name: 'split-pdf', title: 'Split PDF', sub: 'Keep the pages you need.', chips: [['PDF', 'pdf'], ['PDFs', 'lav']] },
  { name: 'organize-pdf', title: 'Reorder PDF pages', sub: 'Move, remove and turn pages.', chips: [['PDF', 'pdf'], ['PDF', 'word']] },
  { name: 'rotate-pdf', title: 'Rotate PDF', sub: 'Turn pages the right way up.', chips: [['PDF', 'pdf'], ['PDF', 'pdf']] },
  { name: 'jpg-to-pdf', title: 'JPG to PDF', sub: 'A page for each photo.', chips: [['JPG', 'lav'], ['PDF', 'pdf']] },
  { name: 'pdf-to-jpg', title: 'PDF to JPG', sub: 'A picture of each page.', chips: [['PDF', 'pdf'], ['JPG', 'lav']] },
];

const html = (p) => `<!doctype html><html><head><style>
@font-face { font-family: S; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 400 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #0B0910; font-family: S, sans-serif; padding: 40px; }
.panel { height: 100%; background: #1F1136; border-radius: 40px; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; position: relative; overflow: hidden; }
.name { color: #F6F3FB; font-weight: 800; font-size: 34px; letter-spacing: -0.02em; }
h1 { color: #F6F3FB; font-weight: 800; font-size: ${p.title.length > 16 ? 92 : 112}px; line-height: 0.95; letter-spacing: -0.045em; max-width: 760px; }
.sub { color: #C9B6FF; font-size: 34px; font-weight: 700; letter-spacing: -0.02em; margin-top: 24px; }
.card { position: absolute; right: 64px; top: 64px; background: #fff; border-radius: 28px; padding: 28px; display: flex; align-items: center; gap: 16px; }
.chip { font-weight: 800; font-size: 26px; letter-spacing: 0.02em; padding: 10px 22px; border-radius: 999px; }
.arrow { font-size: 30px; font-weight: 800; color: #0B0910; }
</style></head><body><div class="panel">
<p class="name">Shongken PDF</p>
<div class="card">${p.chips.map(([t, k], i) => `${i ? '<span class="arrow">→</span>' : ''}<span class="chip" style="background:${T[k][0]};color:${T[k][1]}">${t}</span>`).join('')}</div>
<div><h1>${p.title}</h1><p class="sub">${p.sub}</p></div>
</div></body></html>`;

mkdirSync('public/og', { recursive: true });
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const p of pages) {
  await page.setContent(html(p));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/og/${p.name}.png` });
  console.log('public/og/' + p.name + '.png');
}
await b.close();
