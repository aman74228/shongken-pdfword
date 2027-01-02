// Every tool on emulated phones: iPhone 15 (WebKit, Safari's engine) and Pixel 7 (Chromium).
// Taps instead of clicks, checks the file picker is fully visible without scrolling, runs one real
// job per tool and opens the result. Not a replacement for real phones (memory limits differ).
// Usage: node tests/e2e/phones.mjs <baseUrl>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium, webkit, devices } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const sh = (c, a) => execFileSync(c, a, { encoding: 'utf8' });
const pages = (f) => +/Pages:\s+(\d+)/.exec(sh('pdfinfo', [f]))[1];
let failures = 0;
const check = (ok, m) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); if (!ok) failures++; };

for (const [name, engine, device] of [['iPhone 15', webkit, devices['iPhone 15']], ['Pixel 7', chromium, devices['Pixel 7']]]) {
  const out = `tests/output/phones/${name.replace(/\s/g, '-')}`;
  mkdirSync(out, { recursive: true });
  const browser = await engine.launch();
  const ctx = await browser.newContext({ ...device, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message));
  const dl = async (tap) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 300000 }), tap()]);
    const p = `${out}/${d.suggestedFilename()}`; await d.saveAs(p); return p;
  };
  const visible = async (slug) => {
    await page.goto(base + slug);
    const box = await page.locator('.choose').first().boundingBox();
    check(box && box.y >= 0 && box.y + box.height <= device.viewport.height, `${name} /${slug}: file picker button fully visible (bottom ${Math.round(box.y + box.height)} of ${device.viewport.height})`);
  };

  // Homepage (brief Jan 2027): the H1, search and chips are in the first screen.
  await page.goto(base);
  const hb = await page.locator('.hero .quick').boundingBox();
  check(hb && hb.y + hb.height <= device.viewport.height, `${name} /: search and chips fully visible (bottom ${Math.round(hb.y + hb.height)} of ${device.viewport.height})`);
  await page.locator('#q').tap();
  await page.locator('#q').fill('sbi');
  check((await page.locator('#q-results [role=option]').first().textContent()).startsWith('SBI Clerk'), `${name} /: search "sbi" finds SBI Clerk`);
  // PDF to Word
  await visible('pdf-to-word/');
  await page.locator('[data-empty] [data-input]').setInputFiles('tests/fixtures/pdf/invoice-inr.pdf');
  let f = await dl(() => page.getByRole('button', { name: 'Convert to Word' }).tap());
  check(/₹90,506\.00/.test(sh('python3', ['tests/p2w/dump.py', f])), `${name} PDF to Word: invoice converts, ₹ kept`);
  // Word to PDF (asks before the big download on phones)
  await visible('word-to-pdf/');
  // The page reloads itself once to turn on cross-origin isolation; pick the file after that.
  await page.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 });
  await page.locator('[data-empty] [data-input]').first().setInputFiles('tests/fixtures/invoice-inr.docx');
  await page.getByRole('button', { name: 'Convert to PDF' }).tap();
  const consent = page.getByRole('button', { name: 'Download and convert' });
  await consent.waitFor({ timeout: 30000 }).then(() => check(true, `${name} Word to PDF: asks before the 74 MB download`), () => check(false, `${name} Word to PDF: no download question shown`));
  f = await dl(() => consent.tap());
  check(/₹/.test(sh('pdftotext', [f, '-'])), `${name} Word to PDF: invoice converts, ₹ kept`);
  // Merge
  await visible('merge-pdf/');
  await page.locator('[data-empty] [data-input]').setInputFiles(['tests/fixtures/pdf/resume.pdf', 'tests/fixtures/pdf/long-report.pdf']);
  await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => /page/.test(s.textContent)));
  await page.getByRole('button', { name: 'Move long-report.pdf up' }).tap();
  f = await dl(() => page.getByRole('button', { name: 'Merge PDF' }).tap());
  check(pages(f) === 11, `${name} merge: 11 pages`);
  // Split by tapping pages
  await visible('split-pdf/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/long-report.pdf');
  await page.locator('.pg canvas').nth(2).waitFor();
  await page.locator('.pg [data-face]').nth(1).tap();
  await page.locator('.pg [data-face]').nth(2).tap();
  f = await dl(() => page.getByRole('button', { name: 'Split PDF' }).tap());
  check(pages(f) === 2, `${name} split: tapped 2 pages, got ${pages(f)}`);
  // Rotate
  await visible('rotate-pdf/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/resume.pdf');
  await page.locator('.pg canvas').first().waitFor();
  await page.getByRole('button', { name: 'Turn page 1 right' }).tap();
  f = await dl(() => page.getByRole('button', { name: 'Save rotated PDF' }).tap());
  check(/rot:\s+90/.test(sh('pdfinfo', ['-f', '1', '-l', '1', f])), `${name} rotate: page turned`);
  // Reorder
  await visible('organize-pdf/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/images-landscape.pdf');
  await page.locator('.pg canvas').first().waitFor();
  await page.getByRole('button', { name: 'Remove page 2' }).tap();
  f = await dl(() => page.getByRole('button', { name: 'Save PDF' }).tap());
  check(pages(f) === 2, `${name} reorder: page removed`);
  // JPG to PDF
  await visible('jpg-to-pdf/');
  await page.locator('[data-empty] [data-input]').setInputFiles(['tests/fixtures/images/photo-portrait.jpg', 'tests/fixtures/images/logo.png']);
  await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => /×/.test(s.textContent)));
  f = await dl(() => page.getByRole('button', { name: 'Convert to PDF' }).tap());
  check(pages(f) === 2, `${name} JPG to PDF: 2 pages`);
  // PDF to JPG
  await visible('pdf-to-jpg/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/resume.pdf');
  await page.locator('.pg canvas').first().waitFor();
  f = await dl(() => page.getByRole('button', { name: 'Convert to JPG' }).tap());
  check(/^JPEG/.test(sh('identify', ['-format', '%m', f])), `${name} PDF to JPG: a JPG`);
  // No sideways scrolling on any page
  for (const p of ['', 'about/', 'licenses/', 'privacy/', 'contact/']) {
    await page.goto(base + p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) check(false, `${name} /${p}: scrolls sideways by ${over}px`);
  }
  await browser.close();
}
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
