// Phase 3 extras in a real browser: white background, name and date strip, print sheets.
// Usage: node tests/e2e/photo-extras.mjs <base-url> [chromium|firefox|webkit] [--photo path.jpg]
// --photo: a licensed photo of a person to check the background result (not committed; see report).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
import { readFacts } from '../../src/photo/engine/bytes.ts';

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const photoArg = process.argv.indexOf('--photo');
const realPhoto = photoArg > 0 ? readFileSync(process.argv[photoArg + 1]) : undefined;
const origin = new URL(base).origin;
const browser = await { chromium, firefox, webkit }[name].launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
const offsite = [], errors = [];
page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(origin)) offsite.push(r.url()); });
page.on('pageerror', (e) => errors.push(e.message));
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };

const drawn = async () => Buffer.from(await page.evaluate(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 900, height: 1200 }); const x = c.getContext('2d');
  x.fillStyle = '#7a9a6a'; x.fillRect(0, 0, 900, 1200);
  x.fillStyle = '#3b4a6b'; x.beginPath(); x.ellipse(450, 1260, 390, 450, 0, 0, 7); x.fill();
  x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(450, 510, 165, 225, 0, 0, 7); x.fill();
  return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.92));
}));
async function open(path, buf) {
  await page.goto(base + path);
  await page.locator('[data-input]').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: buf ?? await drawn() });
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
}
async function make() {
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
  const href = await page.locator('[data-download]').getAttribute('href');
  return new Uint8Array(await page.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], href));
}

// White background: offered on exam photos, not on the passport (its guideline forbids software edits).
await open('exam-photo-resizer/neet/');
ok(await page.locator('[data-bg-box]').isVisible(), 'white background is offered for the NEET photo');
await page.goto(base + 'passport-size-photo/');
await open('passport-size-photo/');
ok(!(await page.locator('[data-bg-box]').isVisible()), 'white background is not offered for the passport photo');
// UK visa: no background edit (its guidance forbids software edits); the file meets the minimums.
await open('uk-visa-photo/');
ok(!(await page.locator('[data-bg-box]').isVisible()), 'white background is not offered for the UK visa photo');
{
  const f = readFacts(await make());
  ok(f.kind === 'jpg' && f.width >= 600 && f.height >= 750 && f.width < f.height, `UK visa photo is an upright JPG of at least 600 × 750 (${f.width} × ${f.height})`);
  ok(f.bytes >= 50 * 1024 && f.bytes <= 6_000_000, `UK visa photo is 50 KB to 6 MB (${f.bytes} bytes)`);
}
await open('exam-photo-resizer/neet/', realPhoto);
await page.locator('[data-bg]').check();
await page.waitForFunction(() => !document.querySelector('[data-bg]').disabled, null, { timeout: 60000 });
const note = await page.locator('[data-bg-note]').textContent();
ok(/made white|could not find a person|could not run/.test(note), `background tool answers in plain words: “${note}”`);
const noWebgl = !(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2')));
if (realPhoto && noWebgl) console.log('skip background result: this browser has no WebGL here (the tool says it could not run)');
if (realPhoto && !noWebgl) {
  ok(/made white/.test(note), 'a real photo gets a white background');
  const corner = await page.evaluate(() => { const c = document.querySelector('[data-preview]'); const d = c.getContext('2d').getImageData(2, 2, 1, 1).data; return [...d].slice(0, 3); });
  ok(corner.every((v) => v >= 250), `the corner is white (${corner})`);
  const f = readFacts(await make());
  ok(f.kind === 'jpg', 'the file is still made');
  ok(/made white on your device/.test(await page.locator('[data-notes]').textContent()), 'the result says the background was changed');
}

// Name and date strip: offered in custom size, drawn at the bottom, nothing kept.
await open('resize-image-to-50kb/');
ok(await page.locator('[data-strip-box]').isVisible(), 'name and date strip is offered in custom size');
await page.locator('[data-strip]').check();
await page.locator('[data-strip-name]').fill('Test Candidate');
await page.locator('[data-strip-date]').fill('2026-12-21');
await make();
const bottom = await page.evaluate(async () => {
  const img = document.querySelector('[data-result-img]'); await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const top = Math.round(c.height * 0.81), band = x.getImageData(0, top, c.width, c.height - top).data;
  let white = 0, dark = 0;
  for (let i = 0; i < band.length; i += 4) { if (band[i] > 240 && band[i + 1] > 240) white++; if (band[i] < 60 && band[i + 1] < 60) dark++; }
  return { white: white / (band.length / 4), dark };
});
ok(bottom.white > 0.5 && bottom.dark > 0, `strip is white with dark text (${Math.round(bottom.white * 100)}% white)`);
ok(/name and date/.test(await page.locator('[data-notes]').textContent()), 'the result says the strip was added');
await page.locator('[data-again]').click();
ok((await page.locator('[data-strip-name]').inputValue()) === '', 'Start again clears the name');
await open('exam-photo-resizer/neet/');
ok(!(await page.locator('[data-strip-box]').isVisible()), 'no strip for NEET (its notice does not ask for one)');

// Print sheets for the passport and PAN photos to print.
for (const [path, upload] of [['passport-size-photo/', 'indian-passport-print-photo'], ['pan-card-photo-resize/', 'pan-print-photo']]) {
  await page.goto(base + path);
  await page.locator(`[name="pt-upload"][value="${upload}"]`).check({ force: true });
  await open(path);
  await page.locator(`[name="pt-upload"][value="${upload}"]`).check({ force: true });
  await page.locator('[data-editor]').waitFor({ state: 'visible' }).catch(() => {});
  if (!(await page.locator('[data-editor]').isVisible())) { await page.locator('[data-input]').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await drawn() }); await page.locator('[data-editor]').waitFor({ state: 'visible' }); }
  await make();
  ok(await page.locator('[data-sheet]').isVisible(), `${path} offers print sheets`);
  for (const [paper, w, h, n] of [['postcard', 1200, 1800, 6], ['a4', 3508, 2480, 28]]) {
    const label = await page.locator(`[data-sheet-paper="${paper}"]`).textContent();
    ok(label.includes(`${n} photos`), `${paper} button says “${label}”`);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(`[data-sheet-paper="${paper}"]`).click()]);
    const f = readFacts(new Uint8Array(readFileSync(await dl.path())));
    ok([f.width, f.height].sort().join() === [w, h].sort().join() && f.dpi === 300, `${dl.suggestedFilename()}: ${f.width} × ${f.height} at ${f.dpi} DPI`);
  }
}
await page.goto(base + 'exam-photo-resizer/neet/');
await open('exam-photo-resizer/neet/');
await make();
ok(!(await page.locator('[data-sheet]').isVisible()), 'no print sheet for an upload photo');

ok(offsite.length === 0, `no requests leave the site${offsite.length ? ': ' + offsite.slice(0, 3).join(', ') : ''}`);
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors[0] : ''}`);
await browser.close();
console.log(failures ? `\n${failures} failed (${name})` : `\nAll passed (${name})`);
process.exit(failures ? 1 : 0);
