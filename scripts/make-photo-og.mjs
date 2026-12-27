// Share pictures (Open Graph, 1200×630) for the photo tool pages, in the same flat style as
// scripts/make-og.mjs. Numbers come from the requirements data. Output: public/og/photo-*.png.
// Usage: node scripts/make-photo-og.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { ogHtml, esc } from './og-style.mjs';
import { PHOTO_PAGES, ogName } from '../src/photo/pages.ts';
import { photoSpecs } from '../src/data/photo-specs.ts';
import { kbRangeText } from '../src/photo/engine/plan.ts';
const { chromium } = createRequire(import.meta.url)('playwright');


const chipFor = (p) => {
  if (p.tool.custom) return p.tool.custom.kind === 'signature' ? 'Signature · 10 to 20 KB' : `JPG · up to ${p.tool.custom.kbMax} KB`;
  const s = photoSpecs.find((x) => x.examId === p.tool.exam && x.upload === 'photo') ?? photoSpecs.find((x) => x.examId === p.tool.exam);
  if (p.tableExams && s?.kb) return `${s.label} · ${kbRangeText(s.kb)}`;
  if (p.tableExams && s?.size) return `${s.size.width} × ${s.size.height} ${s.size.unit === 'px' ? 'pixels' : s.size.unit}`;
  return p.tool.mode === 'check' ? 'Pass or fail, rule by rule' : 'Sizes from each official notice';
};
const html = (p) => ogHtml({ brand: 'Shongken', title: esc(p.h1), sub: chipFor(p), size: p.h1.length > 30 ? 76 : 92 });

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
