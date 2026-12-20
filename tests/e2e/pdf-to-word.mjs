// End-to-end test of the real PDF to Word page: every PDF fixture, real downloads, then each
// Word file is opened with python-docx and its text, headings, lists, tables, pictures and page
// numbers are checked. Also checks that nothing is uploaded.
// Usage: node tests/e2e/pdf-to-word.mjs <baseUrl> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const out = `tests/output/p2w-e2e/${which}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const fx = (n) => `tests/fixtures/pdf/${n}`;

const browser = await { chromium, firefox, webkit }[which].launch();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const requests = [];
page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), post: r.postDataBuffer()?.length ?? 0 }));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
const downloads = [];
page.on('download', async (d) => { const p = `${out}/${d.suggestedFilename()}`; await d.saveAs(p); downloads.push(d.suggestedFilename()); });

let failures = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) failures++; };

await page.goto(base + 'pdf-to-word/');
const item = (name) => page.locator('.item', { hasText: name.replace(/\.pdf$/, '.') }).first();
const status = (name) => item(name).getAttribute('data-status');
const files = ['resume.pdf', 'invoice-inr.pdf', 'long-report.pdf', 'hindi-gujarati.pdf', 'images-landscape.pdf',
  'scanned.pdf', 'locked.pdf', 'corrupt.pdf', 'not-a-pdf.pdf'];
await page.locator('[data-empty] [data-input]').setInputFiles(files.map(fx));
await page.waitForFunction(() => ![...document.querySelectorAll('.item')].some((i) => i.dataset.status === 'checking'), null, { timeout: 60000 });

check(await status('corrupt.pdf') === 'error', 'damaged PDF is refused before converting');
check(await status('not-a-pdf.pdf') === 'error', 'text file with .pdf name is refused');
check(await status('locked.pdf') === 'locked', 'locked PDF asks for a password');
check(await page.locator('.item', { hasText: 'resume.pdf' }).locator('[data-thumb] img').count() === 1, 'first-page picture shown');
check(/1 page/.test(await page.locator('.item', { hasText: 'resume.pdf' }).innerText()), 'page count shown');

const t0 = Date.now();
await page.getByRole('button', { name: 'Convert to Word' }).click();
await page.waitForFunction(() => {
  const s = [...document.querySelectorAll('.item')].map((i) => i.dataset.status);
  return !s.includes('waiting') && !s.includes('converting');
}, null, { timeout: 300000 });
console.log(`converted queue in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const it of await page.locator('.item').all()) console.log('   ', (await it.innerText()).replace(/\s+/g, ' ').slice(0, 120));

const scanned = (await item('scanned.pdf').innerText()).replace(/\s+/g, ' ');
check(await status('scanned.pdf') === 'error' && /scan/.test(scanned), `scanned PDF explained: "${scanned.slice(0, 90)}"`);

// Locked: wrong password, then the right one.
const locked = item('locked.pdf');
await locked.locator('[data-pw]').fill('wrong');
await locked.getByRole('button', { name: 'Unlock' }).click();
await locked.getByText('did not open').waitFor({ timeout: 60000 }).catch(() => {});
check(/did not open/.test(await locked.innerText()), 'wrong password explained');
await locked.locator('[data-pw]').fill('test1234');
await locked.getByRole('button', { name: 'Unlock' }).click();
await locked.and(page.locator('[data-status="done"]')).waitFor({ timeout: 60000 }).catch(() => {});
check(await status('locked.pdf') === 'done', 'right password converts');

// Files with notes wait for the person to download.
const hindi = item('hindi-gujarati.pdf');
const hindiNotes = await hindi.locator('[data-notes]').innerText().catch(() => '');
check(/Hindi or Gujarati/.test(hindiNotes), 'note shown for Hindi and Gujarati text');
for (const it of await page.locator('.item[data-status="done"]').all()) {
  const name = (await it.locator('[data-name]').innerText()).trim();
  if (!downloads.includes(name)) await it.getByRole('link', { name: /Download/ }).click();
}
await page.waitForTimeout(1500);
check(await page.locator('[data-touchups]').isVisible(), 'touch-up note shown');

const facts = (n) => {
  const p = `${out}/${n}`;
  if (!existsSync(p)) return null;
  return JSON.parse(execFileSync('python3', ['tests/p2w/facts.py', p]).toString());
};
const expect = {
  'resume.docx': (f) => f.headings[0]?.[1] === 'Riya Sharma' && f.list_items === 5 && f.links === 1 && /Mentored two junior designers/.test(f.text),
  'invoice-inr.docx': (f) => f.tables.length === 1 && f.tables[0][0] === 8 && f.tables[0][1] === 4 && /₹90,506.00/.test(f.tables[0][2]),
  'long-report.docx': (f) => f.page_breaks === 9 && f.footer_has_page && f.footer_has_numpages && /Internal/.test(f.header_text) && f.headings.length >= 20,
  'hindi-gujarati.docx': (f) => /हिंदी में परीक्षण/.test(f.text) && /ગુજરાતીમાં પરીક્ષણ/.test(f.text) && /₹1,25,000/.test(f.text),
  'images-landscape.docx': (f) => f.images >= 2 && f.sections.includes('LANDSCAPE') && f.tables.some((t) => t[1] === 8),
  'locked.docx': (f) => f.text.length > 50,
};
for (const [name, ok] of Object.entries(expect)) {
  const f = facts(name);
  check(!!f && ok(f), `${name}: ${f ? JSON.stringify({ ...f, text: f.text.slice(0, 40) }).slice(0, 220) : 'missing'}`);
}
check(!downloads.some((d) => /scanned|corrupt|not-a-pdf/.test(d)), 'no Word file made from broken or scanned PDFs');

const origin = new URL(base).origin;
const bad = requests.filter((r) => r.method !== 'GET' || r.post > 0 || !(r.url.startsWith(origin) || r.url.startsWith('blob:') || r.url.startsWith('data:')));
check(bad.length === 0, `no file data sent anywhere (${requests.length} requests, all same-origin GET)`);
if (bad.length) console.log(bad.slice(0, 5));

await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
