// Every preset in src/data/photo-specs.ts, in a real browser, from its own page:
// - the made file opens as a picture and passes our own Check my file against the notice
// - the network log shows nothing uploaded: after a picture is chosen, only same-origin GETs
//   with no body (the background engine's files), no POST/PUT, no beacons, nothing offsite.
// Usage: node tests/e2e/photo-all-presets.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
import { readFacts } from '../../src/photo/engine/bytes.ts';
import { photoSpecs } from '../../src/data/photo-specs.ts';
import { planFor, isInk } from '../../src/photo/engine/plan.ts';
import { checkFile } from '../../src/photo/engine/check.ts';
import { PHOTO_PAGES } from '../../src/photo/pages.ts';

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const origin = new URL(base).origin;
const browser = await { chromium, firefox, webkit }[name].launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };

// Network log for the whole run.
const log = [];
let afterPick = false;
page.on('request', (r) => log.push({ url: r.url(), method: r.method(), body: r.postData() ?? null, type: r.resourceType(), afterPick }));
page.on('websocket', (w) => log.push({ url: w.url(), method: 'WEBSOCKET', body: null, type: 'websocket', afterPick }));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const pageFor = (examId) => PHOTO_PAGES.find((p) => p.tool.exam === examId && p.tool.lockExam)?.path;

const picture = (ink) => page.evaluate(async (ink) => {
  const c = Object.assign(document.createElement('canvas'), ink ? { width: 1500, height: 600 } : { width: 1200, height: 1500 });
  const x = c.getContext('2d');
  if (ink) {
    x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#162a66'; x.lineWidth = 8; x.beginPath(); x.moveTo(140, 360);
    for (let i = 0; i < 40; i++) x.lineTo(140 + i * 30, 300 + Math.sin(i * 1.2) * 120);
    x.stroke();
  } else {
    x.fillStyle = '#eceef2'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 3000; i++) { x.fillStyle = `hsl(${(i * 37) % 360} 25% ${45 + (i % 35)}%)`; x.fillRect((i * 97) % 1200, (i * 61) % 1500, 5, 5); }
    x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(600, 600, 230, 300, 0, 0, 7); x.fill();
    x.fillStyle = '#2d3a5c'; x.beginPath(); x.ellipse(600, 1600, 560, 560, 0, 0, 7); x.fill();
  }
  return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.95));
}, ink);

for (const spec of photoSpecs) {
  const path = pageFor(spec.examId);
  ok(!!path, `${spec.id}: has its own page (${path})`);
  if (!path) continue;
  afterPick = false;
  await page.goto(base + path);
  const radio = page.locator(`[name="pt-upload"][value="${spec.id}"]`);
  if (await radio.count()) await radio.check({ force: true });
  const buf = Buffer.from(await picture(isInk(spec.upload) || spec.upload === 'fingers-thumbs'));
  afterPick = true;
  await page.locator('[data-input]').setInputFiles({ name: 'in.jpg', mimeType: 'image/jpeg', buffer: buf });
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
  if (spec.nameDateStrip && await page.locator('[data-strip-box]').isVisible()) {
    await page.locator('[data-strip-name]').fill('Test Candidate');
    await page.locator('[data-strip-date]').fill('2026-12-21');
  }
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 90000 });
  const href = await page.locator('[data-download]').getAttribute('href');
  const out = await page.evaluate(async (u) => {
    const blob = await (await fetch(u)).blob();
    let opens = false;
    try { const bmp = await createImageBitmap(blob); opens = bmp.width > 0; bmp.close?.(); } catch {}
    return { bytes: [...new Uint8Array(await blob.arrayBuffer())], opens };
  }, href);
  const facts = readFacts(new Uint8Array(out.bytes));
  const plan = planFor(spec);
  const results = checkFile(facts, plan);
  const bad = results.filter((r) => r.verdict === 'fail');
  const warn = results.filter((r) => r.verdict === 'warn');
  ok(out.opens, `${spec.id}: the file opens as a picture`);
  ok(bad.length === 0, `${spec.id}: ${facts.width} × ${facts.height}, ${(facts.bytes / 1024).toFixed(1)} KB${facts.dpi ? `, ${facts.dpi} DPI` : ''}${bad.length ? ': ' + bad.map((r) => r.message).join(' | ') : ''}`);
  if (warn.length) console.log(`     note: ${warn.map((r) => r.message).join(' | ')}`);
}

// The network log.
const offsite = log.filter((r) => !/^(blob|data):/.test(r.url) && !r.url.startsWith(origin));
const writes = log.filter((r) => r.method !== 'GET' || r.body);
const later = log.filter((r) => r.afterPick && !/^(blob|data):/.test(r.url));
const laterBad = later.filter((r) => !/\/photo-engine\/|\/_assets\/|\/fonts\//.test(new URL(r.url).pathname));
ok(offsite.length === 0, `network: nothing goes to another site (${log.length} requests logged)${offsite.length ? ': ' + offsite.map((r) => r.url).join(', ') : ''}`);
ok(writes.length === 0, `network: no POST, PUT, beacon or request body${writes.length ? ': ' + writes.map((r) => `${r.method} ${r.url}`).join(', ') : ''}`);
ok(laterBad.length === 0, `network: after a picture is chosen, only the site's own script and engine files load (${later.length} requests)${laterBad.length ? ': ' + laterBad.map((r) => r.url).join(', ') : ''}`);
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);

await browser.close();
console.log(failures ? `\n${failures} failed (${name})` : `\nAll passed (${name}, ${photoSpecs.length} presets)`);
process.exit(failures ? 1 : 0);
