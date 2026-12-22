// Phase 4 presets in a real browser: TNPSC Group 4 (with name and date), Gujarat OJAS, US and UK visa, SAT.
// Usage: node tests/e2e/photo-phase4.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
import { readFacts } from '../../src/photo/engine/bytes.ts';
import { specById } from '../../src/data/photo-specs.ts';
import { planFor, safeBytes } from '../../src/photo/engine/plan.ts';

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const origin = new URL(base).origin;
const browser = await { chromium, firefox, webkit }[name].launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
const offsite = [], errors = [];
page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(origin)) offsite.push(r.url()); });
page.on('pageerror', (e) => errors.push(e.message));
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };

// A busy, noisy picture so small KB targets are a real test.
const picture = async (kind) => Buffer.from(await page.evaluate(async (kind) => {
  const sig = kind === 'signature';
  const c = Object.assign(document.createElement('canvas'), sig ? { width: 1500, height: 500 } : { width: 1200, height: 1500 });
  const x = c.getContext('2d');
  if (sig) {
    x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#13235e'; x.lineWidth = 9; x.beginPath(); x.moveTo(120, 330);
    for (let i = 0; i < 40; i++) x.lineTo(120 + i * 32, 250 + Math.sin(i * 1.3) * 110);
    x.stroke();
  } else {
    x.fillStyle = '#e9ebef'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `hsl(${(i * 37) % 360} 30% ${40 + (i % 40)}%)`; x.fillRect((i * 97) % 1200, (i * 61) % 1500, 6, 6); }
    x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(600, 600, 230, 300, 0, 0, 7); x.fill();
    x.fillStyle = '#2d3a5c'; x.beginPath(); x.ellipse(600, 1600, 560, 560, 0, 0, 7); x.fill();
  }
  return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.95));
}, kind));

async function make(path, specId, before) {
  await page.goto(base + path);
  const spec = specById(specId);
  if (await page.locator(`[name="pt-upload"][value="${specId}"]`).count()) await page.locator(`[name="pt-upload"][value="${specId}"]`).check({ force: true });
  await page.locator('[data-input]').setInputFiles({ name: 'in.jpg', mimeType: 'image/jpeg', buffer: await picture(spec?.upload) });
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
  if (before) await before();
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
  const dl = page.locator('[data-download]');
  const bytes = new Uint8Array(await page.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], await dl.getAttribute('href')));
  return { f: readFacts(bytes), file: await dl.getAttribute('download') };
}

function meets(specId, f, file) {
  const p = planFor(specById(specId));
  const b = p.kb && safeBytes(p.kb);
  ok(f.kind === 'jpg', `${specId}: JPG`);
  if (p.printSize) {
    // May shrink to fit the KB range; the DPI follows so the printed size stays.
    const s = specById(specId).size, cm = (px) => (px / f.dpi) * 2.54;
    ok(f.width >= 200, `${specId}: at least 200 pixels wide (${f.width})`);
    ok(Math.abs(cm(f.width) - s.width) < 0.1 && Math.abs(cm(f.height) - s.height) < 0.1, `${specId}: ${f.width} × ${f.height} at ${f.dpi} DPI prints at ${cm(f.width).toFixed(2)} × ${cm(f.height).toFixed(2)} cm`);
  } else ok(f.width === p.width && f.height === p.height, `${specId}: ${f.width} × ${f.height} (want ${p.width} × ${p.height})`);
  if (b) ok(f.bytes >= b.min && f.bytes <= b.max, `${specId}: ${f.bytes} bytes, inside ${b.min}–${b.max}`);
  if (p.dpiRequired) ok(f.dpi === p.dpi, `${specId}: ${f.dpi} DPI (want ${p.dpi})`);
  ok(file === p.fileName, `${specId}: saved as ${file}`);
}

// TNPSC Group 4: the strip is ticked by itself, sits in the bottom 55 of 170 pixels.
{
  const { f, file } = await make('exam-photo-resizer/tnpsc-group-4/', 'tnpsc-group4-photo', async () => {
    ok(await page.locator('[data-strip]').isChecked(), 'TNPSC: name and date strip is ticked');
    ok(/strip below the line/.test(await page.locator('[data-guide-text]').textContent()), 'TNPSC: guide keeps the face above the strip');
    await page.locator('[data-strip-name]').fill('Test Candidate');
    await page.locator('[data-strip-date]').fill('2026-12-21');
  });
  meets('tnpsc-group4-photo', f, file);
  const band = await page.evaluate(async () => {
    const img = document.querySelector('[data-result-img]'); await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const row = (y) => { const d = x.getImageData(0, y, c.width, 1).data; let w = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235) w++; return w / c.width; };
    return { strip: row(117), above: row(100) };
  });
  ok(band.strip > 0.6 && band.above < 0.6, `TNPSC: strip starts at pixel 115 (row 117 ${Math.round(band.strip * 100)}% white, row 100 ${Math.round(band.above * 100)}%)`);
}
meets('tnpsc-group4-signature', ...Object.values(await make('exam-photo-resizer/tnpsc-group-4/', 'tnpsc-group4-signature')));

// OJAS: the narrow 10–15 KB range.
for (const id of ['gujarat-ojas-photo', 'gujarat-ojas-signature']) meets(id, ...Object.values(await make('exam-photo-resizer/gujarat-ojas/', id)));
for (const id of ['gpsc-photo', 'gpsc-signature']) meets(id, ...Object.values(await make('exam-photo-resizer/gpsc/', id)));

// Visas: square US photo inside the compression floor and 240 kB; no background edit.
meets('us-visa-photo', ...Object.values(await make('us-visa-photo/', 'us-visa-photo')));
ok(!(await page.locator('[data-bg-box]').isVisible()), 'US visa: no white background option');

// SAT: a JPG, no size rules, and the checklist cites College Board.
await page.goto(base + 'sat-photo-requirements/');
ok(await page.locator('.reject-source a[href*="collegeboard.org"]').count() === 1, 'SAT: checklist links its source');
ok(!(await page.locator('#requirements').count()), 'SAT: no requirements table (no size preset)');
await page.locator('[data-input]').setInputFiles({ name: 'in.jpg', mimeType: 'image/jpeg', buffer: await picture('photo') });
await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
await page.locator('[data-make]').click();
await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
ok(/\.jpg$/.test(await page.locator('[data-download]').getAttribute('download')), 'SAT: makes a JPG');

ok(offsite.length === 0, `no requests leave the site${offsite.length ? ': ' + offsite.join(', ') : ''}`);
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
console.log(failures ? `\n${failures} failed (${name})` : `\nAll passed (${name})`);
process.exit(failures ? 1 : 0);
