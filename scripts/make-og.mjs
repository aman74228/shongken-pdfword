// Makes the pictures shown when a page is shared (Open Graph, 1200×630), with Playwright.
// The site's light style and Inter (scripts/og-style.mjs), no stock art. Output is committed in public/og/.
// Usage: node scripts/make-og.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { ogHtml } from './og-style.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const pages = [
  { name: 'default', title: 'Free PDF and photo tools<br>that never upload your files.', sub: 'Word to PDF, PDF to Word, exam photos and more.', chips: [] },
  { name: 'word-to-pdf', title: 'Word to PDF', sub: 'Free, in your browser. Nothing is uploaded.', chips: ['DOCX', 'PDF'] },
  { name: 'pdf-to-word', title: 'PDF to Word', sub: 'Editable paragraphs, headings and tables.', chips: ['PDF', 'DOCX'] },
  { name: 'merge-pdf', title: 'Merge PDF', sub: 'Join PDFs in the order you choose.', chips: ['PDF + PDF', 'PDF'] },
  { name: 'split-pdf', title: 'Split PDF', sub: 'Keep the pages you need.', chips: ['PDF', 'PDFs'] },
  { name: 'organize-pdf', title: 'Reorder PDF pages', sub: 'Move, remove and turn pages.', chips: ['PDF', 'PDF'] },
  { name: 'rotate-pdf', title: 'Rotate PDF', sub: 'Turn pages the right way up.', chips: ['PDF', 'PDF'] },
  { name: 'jpg-to-pdf', title: 'JPG to PDF', sub: 'A page for each photo.', chips: ['JPG', 'PDF'] },
  { name: 'pdf-to-jpg', title: 'PDF to JPG', sub: 'A picture of each page.', chips: ['PDF', 'JPG'] },
  { name: 'trends', brand: 'Shongken Trends', title: 'Rising in India<br>this week', sub: 'From views on Wikipedia in India, updated every day.', chips: [] },
];
const html = (p) => ogHtml({ brand: p.brand ?? (p.name === 'default' ? 'Shongken' : 'Shongken PDF'), title: p.title, sub: p.sub, chips: p.chips, size: p.name === 'default' || p.name === 'trends' ? 88 : p.title.length > 16 ? 96 : 112 });

mkdirSync('public/og', { recursive: true });
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
// Pass names to make only those: node scripts/make-og.mjs trends
const only = process.argv.slice(2);
for (const p of pages.filter((x) => !only.length || only.includes(x.name))) {
  await page.setContent(html(p));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/og/${p.name}.png` });
  console.log('public/og/' + p.name + '.png');
}
await b.close();
