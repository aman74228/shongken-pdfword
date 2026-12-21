// Accessibility check of the photo tool (WCAG 2.2 AA via axe-core) in each state, at 390 and 1440 px,
// plus a keyboard pass: every Tab stop must show a visible focus ring.
// Usage: node tests/e2e/photo-a11y.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axeSource = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const browser = await { chromium, firefox, webkit }[process.argv[3] || 'chromium'].launch();
let bad = 0;
async function axe(page, label) {
  await page.waitForTimeout(400); // let 150–250 ms colour transitions finish
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  for (const v of r.violations) console.log(`FAIL ${label}: ${v.id} – ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target}`);
  if (!r.violations.length) console.log(`ok   ${label}`);
  bad += r.violations.length;
}
for (const width of [390, 1440]) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  await page.goto(`${base}exam-photo-resizer/`);
  await axe(page, `${width}px empty`);
  const jpg = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 800;
    const x = c.getContext('2d'); x.fillStyle = '#abc'; x.fillRect(0, 0, 600, 800);
    return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg')); });
  await page.locator('[data-exam]').selectOption('sbi-clerk');
  await page.locator('[data-input]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg) });
  await page.locator('[data-editor]').waitFor({ state: 'visible' });
  await axe(page, `${width}px editor`);
  await page.locator('[data-make]').click(); await page.locator('[data-result]').waitFor({ state: 'visible' });
  await axe(page, `${width}px result`);
  await page.locator('[data-add]').click();
  await page.locator('[name="pt-mode"][value="check"]').check({ force: true });
  await page.locator('[data-input]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg) });
  await page.locator('[data-result]').waitFor({ state: 'visible' });
  await axe(page, `${width}px check result + set`);
  if (width === 1440) {
    await page.goto(`${base}exam-photo-resizer/`);
    let missing = 0;
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null;
        const s = getComputedStyle(e), sp = e.nextElementSibling && getComputedStyle(e.nextElementSibling);
        const ring = (st) => st && ((st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0) || st.boxShadow !== 'none');
        return { tag: e.tagName + (e.getAttribute('name') ? `[${e.getAttribute('name')}]` : ''), ok: ring(s) || (e.matches('input') && ring(sp)) }; });
      if (f && !f.ok) { missing++; console.log(`FAIL no focus ring on ${f.tag}`); }
    }
    if (!missing) console.log('ok   keyboard: every Tab stop shows focus'); bad += missing;
  }
}
// Phase 3 states: name and date strip open, print sheet buttons showing.
{
  const page = await (await browser.newContext({ viewport: { width: 390, height: 900 } })).newPage();
  const jpg = async () => Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 800;
    const x = c.getContext('2d'); x.fillStyle = '#abc'; x.fillRect(0, 0, 600, 800);
    return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg')); }));
  await page.goto(`${base}resize-image-to-50kb/`);
  await page.locator('[data-input]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await jpg() });
  await page.locator('[data-editor]').waitFor({ state: 'visible' });
  await page.locator('[data-strip]').check();
  await axe(page, '390px strip fields');
  await page.goto(`${base}pan-card-photo-resize/`);
  await page.locator('[data-input]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await jpg() });
  await page.locator('[data-editor]').waitFor({ state: 'visible' });
  await page.locator('[data-make]').click(); await page.locator('[data-sheet]').waitFor({ state: 'visible' });
  await axe(page, '390px print sheet');
}

// Every page (Phase 2), empty state, with the FAQ opened and the requirements table in view.
const pages = ['exam-photo-resizer/neet/', 'exam-photo-resizer/sbi-clerk/', 'exam-photo-resizer/ssc/', 'passport-size-photo/', 'pan-card-photo-resize/',
  'resize-image-in-kb/', 'resize-image-to-20kb/', 'signature-resize/', 'photo-and-signature-resize/', 'check-photo-for-exam/'];
for (const width of [390, 1440]) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  for (const path of pages) {
    await page.goto(base + path);
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    await axe(page, `${width}px ${path}`);
  }
}
await browser.close();
console.log(bad ? `${bad} problems` : 'All passed');
process.exit(bad ? 1 : 0);
