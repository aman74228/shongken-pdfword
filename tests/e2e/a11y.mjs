// Accessibility checks (WCAG 2.2 AA) on every page and on the tools' working states:
//  - axe-core scan at 390 px and 1440 px, empty state and with a file loaded
//  - keyboard: Tab through each page; every stop must show a visible focus ring
//  - the first Tab stop is the "Skip to content" link
// Usage: node tests/e2e/a11y.mjs <baseUrl> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axeSource = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const pages = ['', 'word-to-pdf/', 'pdf-to-word/', 'merge-pdf/', 'split-pdf/', 'organize-pdf/', 'rotate-pdf/', 'jpg-to-pdf/', 'pdf-to-jpg/',
  'about/', 'privacy/', 'terms/', 'contact/', 'licenses/', 'not-a-page/'];
const fx = (n) => `tests/fixtures/pdf/${n}`;
// States with a file loaded: [page, how to load, label]
const states = [
  ['pdf-to-word/', async (p) => { await p.locator('[data-empty] [data-input]').setInputFiles([fx('resume.pdf'), fx('locked.pdf'), fx('corrupt.pdf')]); await p.waitForTimeout(1500); }, 'queue with errors and password box'],
  ['pdf-to-word/', async (p) => { await p.locator('[data-empty] [data-input]').setInputFiles([fx('hindi-gujarati.pdf')]); await p.getByRole('button', { name: 'Convert to Word' }).click(); await p.locator('[data-download]:visible').first().waitFor({ timeout: 60000 }); }, 'done with notes'],
  ['word-to-pdf/', async (p) => { await p.locator('[data-empty] [data-input]').first().setInputFiles(['tests/fixtures/resume.docx', 'tests/fixtures/empty.docx']); await p.waitForTimeout(1500); }, 'selected with an error'],
  ['merge-pdf/', async (p) => { await p.locator('[data-empty] [data-input]').setInputFiles([fx('resume.pdf'), fx('long-report.pdf'), fx('corrupt.pdf')]); await p.waitForTimeout(1500); }, 'list with an error'],
  ['split-pdf/', async (p) => { await p.locator('[data-input]').setInputFiles(fx('long-report.pdf')); await p.locator('.pg canvas').first().waitFor(); await p.locator('[data-ranges]').fill('2-4'); }, 'page grid'],
  ['organize-pdf/', async (p) => { await p.locator('[data-input]').setInputFiles(fx('long-report.pdf')); await p.locator('.pg canvas').first().waitFor(); }, 'page grid with buttons'],
  ['jpg-to-pdf/', async (p) => { await p.locator('[data-empty] [data-input]').setInputFiles(['tests/fixtures/images/photo-landscape.jpg', 'tests/fixtures/images/not-an-image.jpg']); await p.waitForTimeout(1500); }, 'pictures with an error'],
  ['pdf-to-jpg/', async (p) => { await p.locator('[data-input]').setInputFiles(fx('images-landscape.pdf')); await p.locator('.pg canvas').first().waitFor(); }, 'page grid'],
];

const browser = await { chromium, firefox, webkit }[which].launch();
let failures = 0;
const fail = (m) => { failures++; console.log('FAIL ', m); };

async function axe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  for (const v of r.violations) fail(`${label}: ${v.id} (${v.impact}) ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  return r.violations.length;
}

for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const p of pages) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    const n = await axe(page, `${width}px /${p}`);
    if (!n) console.log(`ok    ${width}px /${p}`);
  }
  for (const [p, load, label] of states) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await load(page);
    const n = await axe(page, `${width}px /${p} ${label}`);
    if (!n) console.log(`ok    ${width}px /${p} ${label}`);
  }
  await ctx.close();
}

// Keyboard: Tab through each page.
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
for (const p of pages) {
  await page.goto(base + p, { waitUntil: 'networkidle' });
  let stops = 0, first = '';
  const unseen = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el), w = el.closest('label') ? getComputedStyle(el.closest('label')) : null;
      const ring = (x) => x && ((x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) >= 2) || /rgb/.test(x.boxShadow) && x.boxShadow !== 'none');
      // A borderless field may draw its ring on the box around it (:focus-within), like the homepage search.
      const box = el.tagName === 'INPUT' && el.parentElement?.matches(':focus-within') ? getComputedStyle(el.parentElement) : null;
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      return { name, ring: ring(s) || ring(w) || ring(box), tag: el.tagName };
    });
    if (!f) break;
    stops++;
    if (i === 0) first = f.name;
    if (!f.ring) unseen.push(`${f.tag} "${f.name}"`);
  }
  if (!/skip to content/i.test(first)) fail(`keyboard /${p}: first Tab stop is "${first}", not the skip link`);
  if (unseen.length) fail(`keyboard /${p}: no visible focus on ${[...new Set(unseen)].slice(0, 5).join(', ')}`);
  else console.log(`ok    keyboard /${p}: ${stops} stops, all with a visible focus ring`);
}
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
