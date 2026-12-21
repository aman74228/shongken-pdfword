// Checks every photo tool page (Phase 2) in a real browser.
// Usage: node tests/e2e/photo-pages.mjs <base-url> [chromium|firefox|webkit]
//  - one H1, unique title and description, canonical, the disclaimer
//  - structured data: WebApplication, HowTo, FAQPage, BreadcrumbList, and no rating markup
//  - the tool starts on the right preset, and the upload area is visible at 390 × 844
//  - the KB pages really make a file under their limit, keeping the picture's shape
//  - the requirements table shows a source link on every exam page
//  - no request leaves the site
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
import { PHOTO_PAGES } from '../../src/photo/pages.ts';
import { readFacts } from '../../src/photo/engine/bytes.ts';

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const origin = new URL(base).origin;
const browser = await { chromium, firefox, webkit }[name].launch();
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failures++; };

const offsite = [];
const titles = new Set(), descs = new Set();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(origin)) offsite.push(r.url()); });
  for (const p of PHOTO_PAGES) {
    await page.goto(base + p.path);
    const drop = await page.locator('[data-photo-tool] [data-drop]').boundingBox();
    ok(drop && drop.y + drop.height <= h, `${p.path} upload area visible at ${w} × ${h}`);
    if (w !== 390) continue;
    const info = await page.evaluate(() => ({
      title: document.title,
      desc: document.querySelector('meta[name=description]')?.content,
      h1: document.querySelectorAll('h1').length,
      canonical: document.querySelector('link[rel=canonical]')?.href,
      types: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => JSON.parse(s.textContent)).map((x) => x['@type']),
      text: document.body.innerText,
      sources: document.querySelectorAll('#requirements td a').length,
      exam: document.querySelector('[data-exam]')?.value,
      upload: document.querySelector('[name="pt-upload"]:checked')?.value,
    }));
    ok(!titles.has(info.title) && !descs.has(info.desc), `${p.path} unique title and description`);
    titles.add(info.title); descs.add(info.desc);
    ok(info.h1 === 1, `${p.path} one H1`);
    ok(info.canonical?.endsWith(p.path), `${p.path} canonical`);
    ok(['WebApplication', 'HowTo', 'FAQPage', 'BreadcrumbList'].every((t) => info.types.includes(t)), `${p.path} structured data`);
    ok(!/aggregateRating|"Review"/.test(JSON.stringify(info.types)), `${p.path} no rating markup`);
    ok(info.text.includes('Shongken is independent and not linked to any exam body or government.'), `${p.path} disclaimer`);
    ok(!/guarantee|100% accept|official tool|government approved/i.test(info.text.replace(/No one can promise that|official notice|official GDS portal|exam body’s own notice/gi, '')), `${p.path} no promise or official wording`);
    if (p.tableExams) ok(info.sources > 0, `${p.path} requirements table with sources`);
    if (p.tool.custom) ok(info.exam === 'custom', `${p.path} starts in custom size`);
    else if (p.tool.exam) ok(info.exam === p.tool.exam, `${p.path} starts on ${p.tool.exam}`);
  }
  await page.close();
}

// The KB pages really make a file under their limit, keeping a wide picture wide.
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
for (const n of [20, 50, 100]) {
  await page.goto(`${base}resize-image-to-${n}kb/`);
  const pic = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 });
    const ctx = c.getContext('2d');
    for (let i = 0; i < 3000; i++) { ctx.fillStyle = `hsl(${(i * 37) % 360} 60% ${30 + (i % 50)}%)`; ctx.fillRect((i * 97) % 3000, (i * 53) % 2000, 90, 70); }
    return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.95));
  });
  await page.locator('[data-input]').setInputFiles({ name: 'holiday.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(pic) });
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
  const href = await page.locator('[data-download]').getAttribute('href');
  const fileName = await page.locator('[data-download]').getAttribute('download');
  const bytes = new Uint8Array(await page.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], href));
  const f = readFacts(bytes);
  ok(bytes.length <= n * 1000, `resize-image-to-${n}kb makes ${(bytes.length / 1024).toFixed(1)} KB (≤ ${n} × 1000 bytes)`);
  ok(f.kind === 'jpg' && f.width > f.height, `resize-image-to-${n}kb keeps the wide shape (${f.width} × ${f.height})`);
  ok(fileName === `photo-under-${n}kb.jpg`, `resize-image-to-${n}kb names the file ${fileName}`);
}
ok(offsite.length === 0, `no requests leave the site${offsite.length ? ': ' + offsite.slice(0, 3).join(', ') : ''}`);
await browser.close();
console.log(failures ? `\n${failures} failed (${name})` : `\nAll passed (${name})`);
process.exit(failures ? 1 : 0);
