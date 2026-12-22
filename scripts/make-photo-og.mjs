// Share pictures (Open Graph, 1200×630) for the photo tool pages, in the same flat style as
// scripts/make-og.mjs. Numbers come from the requirements data. Output: public/og/photo-*.png.
// Usage: node scripts/make-photo-og.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { PHOTO_PAGES, ogName } from '../src/photo/pages.ts';
import { photoSpecs } from '../src/data/photo-specs.ts';
import { kbRangeText } from '../src/photo/engine/plan.ts';
const { chromium } = createRequire(import.meta.url)('playwright');

const font = readFileSync('src/brand/fonts/SchibstedGrotesk-latin.woff2').toString('base64');

const chipFor = (p) => {
  if (p.tool.custom) return p.tool.custom.kind === 'signature' ? 'Signature · 10 to 20 KB' : `JPG · up to ${p.tool.custom.kbMax} KB`;
  const s = photoSpecs.find((x) => x.examId === p.tool.exam && x.upload === 'photo') ?? photoSpecs.find((x) => x.examId === p.tool.exam);
  if (p.tableExams && s?.kb) return `${s.label} · ${kbRangeText(s.kb)}`;
  if (p.tableExams && s?.size) return `${s.size.width} × ${s.size.height} ${s.size.unit === 'px' ? 'pixels' : s.size.unit}`;
  return p.tool.mode === 'check' ? 'Pass or fail, rule by rule' : 'Sizes from each official notice';
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = (p) => `<!doctype html><html><head><style>
@font-face { font-family: S; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 400 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #0B0910; font-family: S, sans-serif; padding: 40px; }
.panel { height: 100%; background: #1F1136; border-radius: 40px; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; }
.name { color: #F6F3FB; font-weight: 800; font-size: 34px; letter-spacing: -0.02em; }
h1 { color: #F6F3FB; font-weight: 800; font-size: ${p.h1.length > 30 ? 76 : 92}px; line-height: 0.98; letter-spacing: -0.045em; max-width: 960px; }
.chip { display: inline-block; margin-top: 28px; background: #fff; color: #0B0910; font-weight: 800; font-size: 30px; padding: 14px 28px; border-radius: 999px; }
</style></head><body><div class="panel">
<p class="name">Shongken</p>
<div><h1>${esc(p.h1)}</h1><span class="chip">${esc(chipFor(p))}</span></div>
</div></body></html>`;

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('public/og', { recursive: true });
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const p of PHOTO_PAGES) {
    await page.setContent(html(p));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `public/og/${ogName(p.path)}.png` });
  }
  await b.close();
  console.log(`${PHOTO_PAGES.length} share pictures in public/og/`);
}
