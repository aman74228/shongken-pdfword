// End-to-end test of the Phase 4 page tools on the real pages: merge, split, rotate, reorder,
// JPG to PDF and PDF to JPG. Each download is opened with poppler (pdfinfo, pdftotext) or
// ImageMagick and checked. Also checks that nothing is uploaded.
// Usage: node tests/e2e/page-tools.mjs <baseUrl> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const out = `tests/output/page-tools/${which}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const pdf = (n) => `tests/fixtures/pdf/${n}`;
const img = (n) => `tests/fixtures/images/${n}`;
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8' });
const pages = (f) => +/Pages:\s+(\d+)/.exec(sh('pdfinfo', [f]))[1];
const text = (f, p) => sh('pdftotext', ['-layout', ...(p ? ['-f', `${p}`, '-l', `${p}`] : []), f, '-']);
const rotations = (f) => [...sh('pdfinfo', ['-f', '1', '-l', `${pages(f)}`, f]).matchAll(/rot:\s+(\d+)/g)].map((m) => +m[1]);
const sizes = (f) => [...sh('pdfinfo', ['-f', '1', '-l', `${pages(f)}`, f]).matchAll(/size:\s+([\d.]+) x ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
const unzip = (f) => sh('unzip', ['-Z1', f]).trim().split('\n');

const browser = await { chromium, firefox, webkit }[which].launch();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const requests = [];
page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), post: r.postDataBuffer()?.length ?? 0 }));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });

let failures = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) failures++; };
async function download(click) {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), click()]);
  const p = `${out}/${d.suggestedFilename()}`;
  await d.saveAs(p);
  return p;
}
const t = () => Date.now();
const secs = (t0) => `${((Date.now() - t0) / 1000).toFixed(1)} s`;

// ---- Merge ---------------------------------------------------------------------------
await page.goto(base + 'merge-pdf/');
await page.locator('[data-empty] [data-input]').setInputFiles([pdf('resume.pdf'), pdf('long-report.pdf'), pdf('images-landscape.pdf')]);
await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => /page/.test(s.textContent)), null, { timeout: 30000 });
check(await page.locator('.item [data-thumb] img').count() === 3, 'merge: a first-page picture for each file');
// Move images-landscape to the top with the keyboard-friendly buttons.
await page.getByRole('button', { name: 'Move images-landscape.pdf up' }).click();
await page.getByRole('button', { name: 'Move images-landscape.pdf up' }).click();
const order = await page.locator('.item .name').allInnerTexts();
check(order[0] === 'images-landscape.pdf', `merge: reorder with buttons (${order.join(', ')})`);
let t0 = t();
let f = await download(() => page.getByRole('button', { name: 'Merge PDF' }).click());
check(pages(f) === 14, `merge: 3 + 1 + 10 = ${pages(f)} pages (${secs(t0)})`);
check(/Resume|Aarav|Priya|Experience/i.test(text(f, 4)), 'merge: page 4 is the resume');
const again = await download(() => page.getByRole('button', { name: 'Download PDF' }).click());
check(pages(again) === 14, 'merge: the Download PDF button saves it again');
check(sizes(f)[1][0] > sizes(f)[1][1] && sizes(f)[0][0] < sizes(f)[0][1], 'merge: page sizes kept (portrait, then landscape)');
// Corrupt and locked are refused.
await page.getByRole('button', { name: 'Start over' }).click();
await page.locator('[data-empty] [data-input]').setInputFiles([pdf('resume.pdf'), pdf('corrupt.pdf'), pdf('locked.pdf'), pdf('not-a-pdf.pdf')]);
await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => !/Reading/.test(s.textContent)), null, { timeout: 30000 });
const states = (await page.locator('.item .state').allInnerTexts()).join(' | ');
check(/damaged/.test(states) && /password/.test(states) && /not a PDF inside/.test(states), 'merge: damaged, locked and fake PDFs are explained');
check(await page.getByRole('button', { name: 'Merge PDF' }).isDisabled(), 'merge: button waits until bad files are removed');

// ---- Split ---------------------------------------------------------------------------
await page.goto(base + 'split-pdf/');
await page.locator('[data-input]').setInputFiles(pdf('long-report.pdf'));
await page.locator('.pg').nth(9).waitFor();
check(await page.locator('.pg').count() === 10, 'split: shows 10 pages');
await page.locator('[data-ranges]').fill('2-4, 7');
f = await download(() => page.getByRole('button', { name: 'Split PDF' }).click());
check(pages(f) === 4, `split: "2-4, 7" gives 4 pages (${f.split('/').pop()})`);
check(await page.locator('.pg[data-selected="true"]').count() === 4, 'split: typed ranges light up the pages');
// Tap pages instead
await page.locator('[data-ranges]').fill('');
await page.locator('.pg [data-face]').nth(0).click();
await page.locator('.pg [data-face]').nth(9).click();
check(await page.locator('[data-ranges]').inputValue() === '1, 10', 'split: tapping pages fills in the ranges');
await page.locator('[data-ranges]').fill('1-3, 4-6');
await page.getByLabel('Each range as a separate PDF').check();
f = await download(() => page.getByRole('button', { name: 'Split PDF' }).click());
check(f.endsWith('.zip') && unzip(f).length === 2, `split: separate ranges give a zip of 2 (${f.split('/').pop()})`);
await page.getByLabel('Every page as its own PDF').check();
t0 = t();
f = await download(() => page.getByRole('button', { name: 'Split PDF' }).click());
const each = unzip(f);
check(each.length === 10 && each[0].endsWith('page-01.pdf'), `split: every page gives a zip of 10 (${each[0]}, ${secs(t0)})`);
sh('unzip', ['-o', '-q', f, '-d', `${out}/each`]);
check(pages(`${out}/each/${each[4]}`) === 1, 'split: files in the zip open and have one page');
await page.locator('[data-ranges]').count();
await page.getByLabel('Pick pages').check();
await page.locator('[data-ranges]').fill('3-99');
check(await page.locator('[data-ranges]').getAttribute('aria-invalid') === 'true', 'split: out-of-range pages are marked invalid');
// Locked
await page.getByRole('button', { name: 'Choose another file' }).click();
await page.locator('[data-input]').setInputFiles(pdf('locked.pdf'));
await page.locator('[data-error]').waitFor({ state: 'visible' });
check(/password/.test(await page.locator('[data-error]').innerText()), 'split: locked PDF is explained');

// ---- Rotate --------------------------------------------------------------------------
await page.goto(base + 'rotate-pdf/');
await page.locator('[data-input]').setInputFiles(pdf('images-landscape.pdf'));
await page.locator('.pg').nth(2).waitFor();
await page.getByRole('button', { name: 'Turn page 2 right' }).click();
await page.getByRole('button', { name: 'Turn page 3 left' }).click();
f = await download(() => page.getByRole('button', { name: 'Save rotated PDF' }).click());
check(rotations(f).join() === '0,90,270', `rotate: single pages (${rotations(f).join()})`);
await page.getByRole('button', { name: 'Turn right' }).click();
f = await download(() => page.getByRole('button', { name: 'Save rotated PDF' }).click());
check(rotations(f).join() === '90,180,0', `rotate: all pages (${rotations(f).join()})`);

// ---- Reorder -------------------------------------------------------------------------
await page.goto(base + 'organize-pdf/');
await page.locator('[data-input]').setInputFiles(pdf('long-report.pdf'));
await page.locator('.pg').nth(9).waitFor();
await page.getByRole('button', { name: 'Move page 1 later' }).click();
await page.getByRole('button', { name: 'Remove page 10' }).click();
await page.getByRole('button', { name: 'Turn page 5 right' }).click();
f = await download(() => page.getByRole('button', { name: 'Save PDF' }).click());
const firstWords = (p) => text(f, p).trim().split(/\s+/).slice(0, 6).join(' ');
check(pages(f) === 9, `reorder: 9 pages after removing one (${pages(f)})`);
check(text(f, 2).includes(text(pdf('long-report.pdf'), 1).trim().split('\n')[0].trim()), `reorder: old page 1 is now page 2 ("${firstWords(2)}")`);
check(rotations(f)[4] === 90, 'reorder: page 5 is turned');
// Drag page 9 to the front (mouse)
await page.locator('.pg').nth(0).scrollIntoViewIfNeeded();
const src = page.locator('.pg').nth(2).locator('[data-face]');
const dst = page.locator('.pg').nth(0).locator('[data-face]');
const a = await src.boundingBox(), b = await dst.boundingBox();
await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
await page.mouse.down();
await page.mouse.move(b.x + 10, b.y + b.height / 2, { steps: 8 });
await page.mouse.up();
const firstLabel = await page.locator('.pg [data-num]').first().innerText();
check(/was 3/.test(firstLabel), `reorder: drag moves a page (${firstLabel})`);

// ---- JPG to PDF ----------------------------------------------------------------------
await page.goto(base + 'jpg-to-pdf/');
await page.locator('[data-empty] [data-input]').setInputFiles([img('photo-landscape.jpg'), img('photo-portrait.jpg'), img('logo.png'), img('picture.webp'), img('not-an-image.jpg')]);
await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => !/Reading/.test(s.textContent)), null, { timeout: 30000 });
check(/not a picture/i.test(await page.locator('.item', { hasText: 'not-an-image.jpg' }).innerText()), 'jpg: a text file is refused');
await page.getByRole('button', { name: 'Remove not-an-image.jpg' }).click();
f = await download(() => page.getByRole('button', { name: 'Convert to PDF' }).click());
const s1 = sizes(f);
check(pages(f) === 4, `jpg: 4 pictures, 4 pages (${pages(f)})`);
check(Math.round(s1[0][0]) === 900 && Math.round(s1[0][1]) === 675, `jpg: "same as picture" size, 1200×900 px → ${s1[0].map(Math.round).join('×')} pt`);
sh('pdfimages', ['-list', f]);
const list = sh('pdfimages', ['-list', f]);
check(/jpeg/.test(list) && /1200\s+900/.test(list), 'jpg: the JPG is placed as it is, not re-compressed');
await page.getByLabel('A4').check();
await page.getByLabel('White border').check();
f = await download(() => page.getByRole('button', { name: 'Convert to PDF' }).click());
const s2 = sizes(f);
check(Math.round(s2[0][0]) === 842 && Math.round(s2[1][0]) === 595, `jpg: A4, turned to suit each picture (${s2.slice(0, 2).map((s) => s.map(Math.round).join('×')).join(', ')})`);
sh('pdftoppm', ['-r', '40', '-png', '-f', '1', '-l', '1', f, `${out}/jpg-a4`]);

// ---- PDF to JPG ----------------------------------------------------------------------
await page.goto(base + 'pdf-to-jpg/');
await page.locator('[data-input]').setInputFiles(pdf('images-landscape.pdf'));
await page.locator('.pg').nth(2).waitFor();
t0 = t();
f = await download(() => page.getByRole('button', { name: 'Convert to JPG' }).click());
const jpgs = unzip(f);
check(jpgs.length === 3, `pdf-to-jpg: zip of 3 JPGs (${secs(t0)})`);
sh('unzip', ['-o', '-q', f, '-d', `${out}/jpgs`]);
const dims = sh('identify', ['-format', '%m %w %h\n', `${out}/jpgs/${jpgs[1]}`]).trim();
check(/^JPEG \d+ \d+$/.test(dims) && +dims.split(' ')[1] > +dims.split(' ')[2], `pdf-to-jpg: page 2 is a landscape JPG (${dims})`);
await page.locator('.pg [data-face]').nth(1).click();
await page.locator('.pg [data-face]').nth(2).click();
await page.getByLabel('High (300 dpi)').check();
f = await download(() => page.getByRole('button', { name: 'Convert to JPG' }).click());
const one = sh('identify', ['-format', '%m %w %h', f]).trim();
check(f.endsWith('.jpg') && /^JPEG/.test(one), `pdf-to-jpg: one page gives a single JPG at 300 dpi (${one})`);

// ---- No uploads ----------------------------------------------------------------------
const posts = requests.filter((r) => r.method !== 'GET' || r.post > 0);
const offsite = requests.filter((r) => !r.url.startsWith(new URL(base).origin) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
check(posts.length === 0, `no data sent (${posts.length} non-GET or body requests)`);
check(offsite.length === 0, `no requests to other sites (${offsite.map((r) => r.url).join(', ')})`);

await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
