// End-to-end test of the photo tool in a real browser.
// Usage: node tests/e2e/photo-tool.mjs <base-url> [chromium|firefox|webkit] [--phone]
// Every test picture is drawn by this script (no real people). Checks:
//  - every preset's output meets its own rules for several input pictures
//  - EXIF rotation is honoured, signatures are cleaned, Check my file explains failures
//  - the ZIP holds the files, Start again clears them
//  - no request leaves the page's own server, and nothing is ever POSTed
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit, devices } = require('playwright');
import { readFacts } from '../../src/photo/engine/bytes.ts';
import { planFor, isInk } from '../../src/photo/engine/plan.ts';
import { checkFile } from '../../src/photo/engine/check.ts';
import { photoSpecs } from '../../src/data/photo-specs.ts';

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const phone = process.argv.includes('--phone');
const engine = { chromium, firefox, webkit }[name];
const origin = new URL(base).origin;

const browser = await engine.launch();
const context = await browser.newContext(phone ? { ...devices[name === 'webkit' ? 'iPhone 13' : 'Pixel 7'], acceptDownloads: true } : { viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const offsite = [];
const posts = [];
page.on('request', (r) => {
  if (!r.url().startsWith(origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) offsite.push(r.url());
  if (r.method() !== 'GET') posts.push(`${r.method()} ${r.url()}`);
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failures++; };

await page.goto(`${base}exam-photo-resizer/`);

// ------------------------------------------------------------------ test pictures, drawn in the page
const pictures = await page.evaluate(async () => {
  const draw = (w, h, fn, type = 'image/jpeg', q = 0.92) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), type, q));
  };
  const portrait = (ctx, w, h) => {
    ctx.fillStyle = '#9fb3c8'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { // texture so JPEG sizes are realistic
      ctx.fillStyle = `hsl(${(i * 37) % 360} 30% ${40 + (i % 30)}%)`;
      ctx.fillRect((i * 97) % w, (i * 53) % h, w / 40, h / 40);
    }
    ctx.fillStyle = '#3b4a6b'; ctx.beginPath(); ctx.ellipse(w / 2, h * 1.05, w * 0.42, h * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c99a78'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.42, w * 0.17, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.24, w * 0.18, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  };
  const signature = (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#efe6d2'); g.addColorStop(1, '#8a826f'); // cream paper fading into shadow
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1b2a6b'; ctx.lineWidth = Math.max(3, w / 160); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.6);
    for (let x = 0.2; x <= 0.8; x += 0.02) ctx.lineTo(w * x, h * (0.5 + 0.15 * Math.sin(x * 30)));
    ctx.stroke();
  };
  const arrow = (ctx, w, h) => { // tall arrow pointing up when upright; stored sideways for the EXIF test
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#222'; ctx.fillRect(w * 0.1, h * 0.4, w * 0.8, h * 0.2);
  };
  return {
    big: await draw(4000, 3000, portrait),
    small: await draw(200, 150, portrait),
    png: await draw(800, 1000, portrait, 'image/png'),
    tall: await draw(1200, 1600, portrait, 'image/webp', 0.9),
    signature: await draw(1600, 600, signature),
    sideways: await draw(800, 400, arrow),
  };
});
const buf = (a) => Buffer.from(a);

// A JPEG with an EXIF Orientation = 6 tag: stored 800×400, shown 400×800.
function withOrientation6(jpeg) {
  const tiff = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0];
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const app1 = [0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  return Buffer.from([...jpeg.slice(0, 20), ...app1, ...jpeg.slice(20)]); // after SOI + JFIF
}

const inputs = [
  ['4000×3000 JPEG', { name: 'big.jpg', mimeType: 'image/jpeg', buffer: buf(pictures.big) }],
  ['200×150 JPEG', { name: 'small.jpg', mimeType: 'image/jpeg', buffer: buf(pictures.small) }],
  ['PNG', { name: 'photo.png', mimeType: 'image/png', buffer: buf(pictures.png) }],
  ['WebP', { name: 'photo.webp', mimeType: 'image/webp', buffer: buf(pictures.tall) }],
];

async function choose(specId, mode = 'make') {
  await page.locator(`[name="pt-mode"][value="${mode}"]`).check({ force: true });
  const spec = photoSpecs.find((s) => s.id === specId);
  await page.locator('[data-exam]').selectOption(spec.examId);
  await page.locator(`[name="pt-upload"][value="${specId}"]`).check({ force: true });
}

async function make(file) {
  await page.locator('[data-input]').setInputFiles(file);
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
  const href = await page.locator('[data-download]').getAttribute('href');
  const bytes = await page.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], href);
  return new Uint8Array(bytes);
}

// ------------------------------------------------------------------ every preset meets its own rules
for (const spec of photoSpecs) {
  const plan = planFor(spec);
  const list = isInk(spec.upload) ? [['ink-on-paper scan', { name: 'sign.jpg', mimeType: 'image/jpeg', buffer: buf(pictures.signature) }]] : inputs;
  for (const [label, file] of list) {
    await choose(spec.id);
    const out = await make(file);
    const facts = readFacts(out);
    const bad = checkFile(facts, plan).filter((r) => r.verdict !== 'pass');
    const tone = await page.locator('[data-verdict]').getAttribute('data-tone');
    ok(bad.length === 0 && tone === 'pass', `${spec.id} from ${label}: ${(facts.bytes / 1024).toFixed(1)} KB ${facts.width}×${facts.height}${bad.length ? ' — ' + bad.map((b) => b.message).join(' / ') : ''}`);
    await page.locator('[data-again]').click();
  }
}

// ------------------------------------------------------------------ EXIF rotation
await choose('neet-ug-fingers-thumbs');
{
  const out = await make({ name: 'rotated.jpg', mimeType: 'image/jpeg', buffer: withOrientation6(pictures.sideways) });
  const f = readFacts(out);
  ok(f.height > f.width, `EXIF orientation 6 is honoured (output ${f.width}×${f.height})`);
  await page.locator('[data-again]').click();
}

// ------------------------------------------------------------------ signature cleanup
await choose('jee-main-signature');
{
  const out = await make({ name: 'sign.jpg', mimeType: 'image/jpeg', buffer: buf(pictures.signature) });
  const px = await page.evaluate(async (bytes) => {
    const b = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const at = (fx, fy) => x.getImageData(Math.floor(b.width * fx), Math.floor(b.height * fy), 1, 1).data[0];
    let darkest = 255;
    const d = x.getImageData(0, 0, b.width, b.height).data;
    for (let i = 0; i < d.length; i += 4) darkest = Math.min(darkest, d[i]);
    return { corners: [at(0.02, 0.05), at(0.98, 0.05), at(0.02, 0.95), at(0.98, 0.95)], darkest };
  }, [...out]);
  ok(px.corners.every((v) => v >= 245), `signature paper and shadow turned white (corners ${px.corners.join(', ')})`);
  ok(px.darkest <= 60, `signature ink stays dark (darkest ${px.darkest})`);
  await page.locator('[data-add]').click();
  ok(await page.locator('[data-next] button').isVisible(), 'offers the next upload for the same exam');
}

// ------------------------------------------------------------------ ZIP of the set
await choose('jee-main-photo');
await make(inputs[0][1]);
await page.locator('[data-add]').click();
ok((await page.locator('[data-tray-list] li').count()) === 2, 'two files in my set');
{
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-zip]').click()]);
  const zip = await (await import('node:fs/promises')).readFile(await dl.path());
  const names = [];
  for (let i = 0; i + 46 < zip.length; i++) {
    if (zip.readUInt32LE(i) === 0x02014b50) names.push(zip.subarray(i + 46, i + 46 + zip.readUInt16LE(i + 28)).toString());
  }
  ok(names.sort().join() === 'jee-main-2027-photo.jpg,jee-main-2027-signature.jpg', `ZIP holds ${names.join(', ')}`);
}

// ------------------------------------------------------------------ files are grouped by exam
await choose('neet-ug-photo');
await make(inputs[0][1]);
await page.locator('[data-add]').click();
{
  const groups = await page.locator('[data-tray-list] .group').evaluateAll((g) => g.map((x) => [x.dataset.group, x.querySelectorAll('li').length]));
  ok(JSON.stringify(groups) === JSON.stringify([['neet-ug', 1], ['jee-main', 2]]), `my set is grouped by exam, selected exam first (${JSON.stringify(groups)})`);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-zip="neet-ug"]').click()]);
  ok(dl.suggestedFilename() === 'neet-ug-files.zip', `each exam has its own ZIP (${dl.suggestedFilename()})`);
}

// ------------------------------------------------------------------ details and sources
{
  const toggle = page.locator('[data-spec-toggle]');
  ok(await page.locator('[data-spec-more]').isHidden(), 'rules card starts as one summary line');
  await toggle.click();
  ok((await toggle.getAttribute('aria-expanded')) === 'true' && await page.locator('[data-spec-more]').isVisible(), '"Details and sources" opens the rules and sources');
  await toggle.click();
}

// ------------------------------------------------------------------ check my file
await choose('cuet-ug-photo', 'check');
await page.locator('[data-input]').setInputFiles(inputs[0][1]);
await page.locator('[data-result]').waitFor({ state: 'visible' });
const checkText = await page.locator('[data-checks]').innerText();
ok(/Too big: [\d.]+ KB\. Must be 10 to 200 KB\./.test(checkText), `Check my file explains a big file: ${checkText.split('\n').find((l) => /Too big/.test(l))}`);
ok((await page.locator('[data-verdict]').getAttribute('data-tone')) === 'fail', 'the verdict says fail');
// The live region is written just after the result shows; wait for it rather than race it.
await page.waitForFunction(() => /problem/.test(document.querySelector('[data-live]')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
ok(/problem/.test(await page.locator('[data-live]').innerText()), 'the result is announced to screen readers');
ok(/Pixels: 4000 × 3000 pixels/.test(checkText), 'Check my file reports the pixel size');
ok(/Wrong shape: this picture is wide, but a photo here should be tall/.test(checkText), 'Check my file flags a landscape picture given as a photo');

// ------------------------------------------------------------------ fix this file
ok(await page.locator('[data-fix]').isVisible(), 'Fix this file is offered when a check fails');
await page.locator('[data-fix]').click();
await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
ok(await page.locator('[name="pt-mode"][value="make"]').isChecked(), 'Fix this file switches to Make my file');
ok(await page.locator('[name="pt-upload"][value="cuet-ug-photo"]').isChecked(), 'with the same exam and upload');
await page.locator('[data-make]').click();
await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
ok((await page.locator('[data-verdict]').getAttribute('data-tone')) === 'pass', 'the fixed file passes');

// ------------------------------------------------------------------ shape warning: a photo given as a signature
await choose('neet-ug-signature', 'check');
await page.locator('[data-input]').setInputFiles({ name: 'portrait.webp', mimeType: 'image/webp', buffer: buf(pictures.tall) });
await page.locator('[data-result]').waitFor({ state: 'visible' });
ok(/Wrong shape: this picture is tall, but a signature here should be wide/.test(await page.locator('[data-checks]').innerText()), 'a portrait photo checked as a signature gets a shape warning');

// ------------------------------------------------------------------ wrong file type
await page.locator('[name="pt-mode"][value="make"]').check({ force: true });
await page.locator('[data-input]').setInputFiles({ name: 'form.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') });
await page.locator('[data-error]').filter({ hasText: 'This is a PDF' }).waitFor({ timeout: 5000 }).catch(() => {});
ok(/This is a PDF/.test(await page.locator('[data-error]').innerText()), 'a PDF gets a clear message');

// ------------------------------------------------------------------ start again clears everything
await page.locator('[data-input]').setInputFiles(inputs[1][1]);
await page.locator('[data-editor]').waitFor({ state: 'visible' });
await page.locator('[data-make]').click();
await page.locator('[data-result]').waitFor({ state: 'visible' });
await page.locator('[data-again]').click();
ok(await page.locator('[data-tray]').isHidden(), 'Start again empties my set');
ok(!(await page.locator('[data-result-img]').getAttribute('src')), 'Start again drops the picture');
const stored = await page.evaluate(() => localStorage.length + sessionStorage.length);
ok(stored === 0, 'nothing is kept in browser storage');

// ------------------------------------------------------------------ picker above the fold
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  const p2 = await (await browser.newContext({ viewport: vp })).newPage();
  await p2.goto(`${base}exam-photo-resizer/`);
  const low = [];
  for (const exam of [...new Set(photoSpecs.map((s) => s.examId))]) {
    await p2.locator('[data-exam]').selectOption(exam);
    const bottom = await p2.evaluate(() => document.querySelector('[data-drop]').getBoundingClientRect().bottom);
    if (bottom > vp.height) low.push(`${exam} ${Math.round(bottom)}`);
  }
  ok(low.length === 0, `upload area fully visible without scrolling at ${vp.width} × ${vp.height}${low.length ? ': ' + low.join(', ') : ''}`);
  await p2.close();
}

// ------------------------------------------------------------------ network
ok(offsite.length === 0, `no requests leave the site${offsite.length ? ': ' + offsite.join(', ') : ''}`);
ok(posts.length === 0, `nothing is sent (no POST/PUT)${posts.length ? ': ' + posts.join(', ') : ''}`);
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);

await browser.close();
console.log(failures ? `\n${failures} failed (${name}${phone ? ', phone' : ''})` : `\nAll passed (${name}${phone ? ', phone' : ''})`);
process.exit(failures ? 1 : 0);
