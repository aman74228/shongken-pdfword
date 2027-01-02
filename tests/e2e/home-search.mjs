// Homepage search and "What next?": typing, arrow keys, Enter, Escape, "/", the empty state,
// screen reader labels (axe), no layout shift, and the "What next?" links on tool, exam and trend pages.
// Usage: node tests/e2e/home-search.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd()] }), 'utf8');

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const browser = await { chromium, firefox, webkit }[name].launch();
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };
const path = (u) => new URL(u).pathname.replace(new URL(base).pathname, '/');

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  window.__cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
});
const home = async () => { await page.goto(base); await page.waitForLoadState('networkidle'); };
const q = page.locator('#q');
const opts = page.locator('#q-results [role=option]');

await home();
// "/" focuses the search from anywhere on the page
await page.locator('body').click({ position: { x: 5, y: 600 } });
await page.keyboard.press('/');
ok(await q.evaluate((el) => el === document.activeElement), '"/" focuses the search box');
ok((await q.inputValue()) === '', '"/" is not typed into the box');

for (const [term, first] of [['sbi', 'SBI Clerk'], ['signature 20 kb', null], ['word', 'Word to PDF'], ['visa', null]]) {
  await q.fill(term);
  const n = await opts.count();
  const names = await opts.locator('.search-opt-name').allTextContents();
  ok(n > 0 && (!first || names[0] === first), `"${term}" → ${names.join(', ')}`);
  ok((await q.getAttribute('aria-expanded')) === 'true', `"${term}": aria-expanded is true`);
}
await q.fill('visa');
ok((await opts.locator('.search-opt-name').allTextContents()).every((t) => /visa/i.test(t)), '"visa" shows only visa pages');

// Arrow keys move the choice; aria-activedescendant follows; Enter opens it
await q.fill('word');
await q.press('ArrowDown');
await q.press('ArrowDown');
const activeId = await q.getAttribute('aria-activedescendant');
ok(activeId === 'q-opt-1' && (await page.locator(`#${activeId}`).getAttribute('aria-selected')) === 'true', 'ArrowDown twice picks the second result');
await q.press('ArrowUp');
ok((await q.getAttribute('aria-activedescendant')) === 'q-opt-0', 'ArrowUp goes back');
// (PDF to Word, not Word to PDF: that page reloads once to turn on cross-origin isolation.)
await q.press('ArrowDown');
await Promise.all([page.waitForURL(/pdf-to-word\/$/), q.press('Enter')]);
ok(path(page.url()) === '/pdf-to-word/', 'Enter opens the chosen result (PDF to Word)');

// Enter with nothing chosen opens the first result
await home();
await q.fill('sbi');
await Promise.all([page.waitForURL(/sbi-clerk\/$/), q.press('Enter')]);
ok(path(page.url()) === '/exam-photo-resizer/sbi-clerk/', 'Enter with nothing chosen opens the first result (SBI Clerk)');

// Empty state: message, 3 main tools, announced
await home();
await q.fill('xyz');
const empty = page.locator('[data-search-empty]');
ok(await empty.isVisible(), '"xyz" shows the empty state');
ok((await empty.locator('p').first().textContent()).includes('We don’t have that yet.'), 'Empty state says "We don’t have that yet."');
const mains = await empty.locator('a').allTextContents();
ok(mains.join('|') === 'Word to PDF|PDF to Word|Exam photo resizer', `Empty state links: ${mains.join(', ')}`);
ok((await page.locator('[data-search-status]').textContent()).includes('We don’t have that yet.'), 'Screen readers hear the empty state');
ok((await q.getAttribute('aria-expanded')) === 'false', 'No listbox open when nothing matches');
// Tab reaches the empty-state links without closing the panel
await q.press('Tab');
ok(await empty.locator('a').first().evaluate((el) => el === document.activeElement) && await empty.isVisible(), 'Tab moves into the empty-state links');

// Escape closes; clicking outside closes
await q.fill('pdf');
await q.press('Escape');
ok(await page.locator('[data-search-panel]').isHidden(), 'Escape closes the results');
await q.fill('pdf');
await page.mouse.click(1350, 200);
ok(await page.locator('[data-search-panel]').isHidden(), 'Clicking outside closes the results');

// Click an option
await q.fill('merge');
await Promise.all([page.waitForURL(/merge-pdf\/$/), opts.first().click()]);
ok(path(page.url()) === '/merge-pdf/', 'Clicking a result opens it');

// axe with the results open and with the empty state
for (const term of ['signature', 'xyz']) {
  await home();
  await q.fill(term);
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.length}`));
  ok(r.length === 0, `axe with "${term}" typed: ${r.join(', ') || 'no problems'}`);
}

// No layout shift from loading, typing or the results panel
await home();
await q.fill('photo');
await page.waitForTimeout(300);
const cls = await page.evaluate(() => window.__cls);
ok(cls < 0.01, `Layout shift ${cls.toFixed(4)}`);

// Phone: H1, search and chips are in the first screen
const phone = await browser.newPage({ viewport: { width: 375, height: 667 } });
await phone.goto(base);
const chipsBottom = await phone.locator('.quick').evaluate((el) => el.getBoundingClientRect().bottom);
ok(chipsBottom <= 667, `Phone 375 × 667: chips end at ${Math.round(chipsBottom)} px`);

// "What next?"
const nextOf = async (p) => {
  await page.goto(base + p);
  await page.waitForLoadState('networkidle'); // Word to PDF reloads once for cross-origin isolation
  if (p === 'word-to-pdf/') await page.waitForFunction(() => window.crossOriginIsolated, null, { timeout: 15000 }).catch(() => {});
  return page.locator('.what-next .tool-tile').evaluateAll((as) => as.map((a) => [a.querySelector('.tool-tile-name').textContent.trim(), a.getAttribute('href')]));
};
const wtp = await nextOf('word-to-pdf/');
ok(wtp.map((x) => x[0]).join('|') === 'PDF to Word|Exam photo resizer|Signature resize', `Word to PDF → ${wtp.map((x) => x[0]).join(', ')}`);
const sbi = await nextOf('exam-photo-resizer/sbi-clerk/');
ok(sbi.length === 3 && /signature/i.test(sbi[0][0]) && sbi[0][1].endsWith('sbi-clerk/#signature') && sbi[1][0] === 'Word to PDF', `SBI Clerk → ${sbi.map((x) => x[0]).join(', ')}`);
// The #signature link, followed on the page itself, switches the tool to the signature
await page.locator('.what-next .tool-tile').first().click();
await page.waitForTimeout(200);
const checked = await page.locator('[name="pt-upload"]:checked + span').textContent();
ok(checked === 'Signature', `Following it selects "${checked}"`);
await page.goto(base + 'exam-photo-resizer/sbi-clerk/#signature');
ok((await page.locator('[name="pt-upload"]:checked + span').textContent()) === 'Signature', 'Opening …/sbi-clerk/#signature starts on the signature');
const uk = await nextOf('uk-visa-photo/');
ok(uk.length === 2 && uk[0][0] === 'Word to PDF', `UK visa (no signature) → ${uk.map((x) => x[0]).join(', ')}`);
for (const p of ['merge-pdf/', 'resize-image-to-20kb/', 'signature-resize/', 'check-photo-for-exam/']) {
  const l = await nextOf(p);
  ok(l.length === 3 && !l.some((x) => x[1].endsWith(p)), `${p} → ${l.map((x) => x[0]).join(', ')}`);
}
// A trend topic: "See all trends" + 2 from the same category
await page.goto(base + 'trends/');
const topic = await page.locator('a[href*="/trends/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')).find((h) => /\/trends\/[^/]+\/$/.test(h) && !/\/(all|methodology|game|calls)\/$/.test(h)));
if (topic) {
  await page.goto(new URL(topic, base).href);
  const cat = (await page.locator('.tags .badge').first().textContent()).trim();
  const links = await page.locator('.what-next .tool-tile').evaluateAll((as) => as.map((a) => [a.querySelector('.tool-tile-name').textContent.trim(), a.querySelector('.tool-tile-blurb').textContent]));
  ok(links[0]?.[0] === 'See all trends' && links.length <= 3 && links.slice(1).every((x) => x[1].startsWith(cat)), `Trend page (${cat}) → ${links.map((x) => x[0]).join(', ')}`);
} else ok(true, 'No trend pages in this build (skipped)');

await browser.close();
console.log(failures ? `\n${failures} failed` : '\nAll passed');
process.exit(failures ? 1 : 0);
