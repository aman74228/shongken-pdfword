// End-to-end test of the real Word to PDF page: every fixture, real downloads, then the PDFs are
// opened with pdftotext/pdfinfo and their text and pages checked. Also checks that nothing is uploaded.
// Usage: node tests/e2e/word-to-pdf.mjs <baseUrl> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const out = `tests/output/w2p/${which}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const fx = (n) => `tests/fixtures/${n}`;

const browser = await { chromium, firefox, webkit }[which].launch();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const requests = [];
page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), post: r.postDataBuffer()?.length ?? 0 }));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const downloads = [];
page.on('download', async (d) => { const p = `${out}/${d.suggestedFilename()}`; await d.saveAs(p); downloads.push(d.suggestedFilename()); });

let failures = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) failures++; };

await page.goto(base + 'word-to-pdf/');
await page.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 });
check(true, 'page is cross-origin isolated');

const status = (name) => page.locator('.item', { hasText: name }).first().getAttribute('data-status');
const files = ['resume.docx', 'invoice-inr.docx', 'long-report.docx', 'hindi-gujarati.docx', 'images-landscape.docx',
  'resume-legacy.doc', 'other-fonts.docx', 'locked.docx', 'corrupt.docx', 'empty.docx', 'not-a-word-file.docx'];
await page.locator('[data-empty] [data-input]').setInputFiles(files.map(fx));
await page.waitForFunction(() => ![...document.querySelectorAll('.item')].some((i) => i.dataset.status === 'checking'));

check(await status('corrupt.docx') === 'error', 'corrupt file is refused before converting');
check(await status('empty.docx') === 'error', 'empty file is refused');
check(await status('not-a-word-file.docx') === 'error', 'text file with .docx name is refused');
check(await status('locked.docx') === 'locked', 'locked file asks for a password');
const notes = await page.locator('.item', { hasText: 'other-fonts.docx' }).locator('[data-notes]').innerText();
check(/Aptos/.test(notes) && /Georgia/.test(notes), `font warning shown before converting: "${notes.slice(0, 80)}…"`);
check(!/Calibri/.test(notes), 'Calibri is not flagged (it has a same-size match)');

const t0 = Date.now();
await page.getByRole('button', { name: 'Convert to PDF' }).click();
await page.waitForFunction(() => {
  const s = [...document.querySelectorAll('.item')].map((i) => i.dataset.status);
  return !s.includes('waiting') && !s.includes('converting');
}, null, { timeout: 600000 });
console.log(`converted queue in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// Locked file: wrong password, then the right one.
const locked = page.locator('.item', { hasText: 'locked.docx' });
await locked.locator('[data-pw]').fill('wrong');
await locked.getByRole('button', { name: 'Unlock' }).click();
await page.getByRole('button', { name: 'Convert to PDF' }).click();
await locked.getByText('did not open').waitFor({ timeout: 180000 }).catch(() => {});
const lockedText = await locked.innerText();
check(/did not open/.test(lockedText), 'wrong password is explained');
await locked.locator('[data-pw]').fill('test1234');
await locked.getByRole('button', { name: 'Unlock' }).click();
await page.getByRole('button', { name: 'Convert to PDF' }).click();
await page.waitForFunction(() => !document.querySelector('.item[data-status="converting"],.item[data-status="waiting"]'), null, { timeout: 120000 });
check(await status('locked') === 'done', 'locked file converts with the right password');
await page.waitForTimeout(2000);

// Open every PDF and check what is inside.
const text = (f) => execFileSync('pdftotext', ['-layout', `${out}/${f}`, '-'], { encoding: 'utf8' });
const pages = (f) => Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [`${out}/${f}`], { encoding: 'utf8' }))[1]);
const expect = {
  'resume.pdf': (t) => t.length > 200,
  'invoice-inr.pdf': (t) => t.includes('₹'),
  'long-report.pdf': (t, n) => t.includes('Page 3 of 10') && n === 10,
  'hindi-gujarati.pdf': (t) => /[\u0900-\u097F]/.test(t) && /[\u0A80-\u0AFF]/.test(t),
  'images-landscape.pdf': (t, n) => n === 3,
  'resume-legacy.pdf': (t) => t.length > 200,
  'other-fonts.pdf': (t) => t.includes('Quarterly letter'),
  'locked.pdf': (t) => t.length > 200,
};
for (const [f, fn] of Object.entries(expect)) {
  let ok = false;
  try { ok = fn(text(f), pages(f)); } catch { ok = false; }
  check(ok, `${f}: downloaded, opened and checked`);
}
check(!downloads.some((d) => /corrupt|empty|not-a-word/.test(d)), 'no PDF made from broken files');
const thumbs = await page.locator('.item[data-status="done"] .thumb img').count();
check(thumbs >= 8, `page previews shown (${thumbs})`);

// Nothing uploaded: every request is a same-origin GET with no body.
const origin = new URL(base).origin;
const bad = requests.filter((r) => !r.url.startsWith(origin) && !r.url.startsWith('blob:') && !r.url.startsWith('data:') || r.method !== 'GET' || r.post > 0);
check(bad.length === 0, `network: ${requests.length} requests, all same-origin GETs with no body${bad.length ? ' — ' + JSON.stringify(bad.slice(0, 3)) : ''}`);

await page.screenshot({ path: `${out}/done.png`, fullPage: false });
writeFileSync(`${out}/summary.json`, JSON.stringify({ which, failures, downloads }, null, 2));
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
await browser.close();
process.exit(failures ? 1 : 0);
