// Screenshots of the Trends pages at phone and desktop widths.
// Usage: node tests/e2e/trends-shots.mjs <base-url> <out-dir> [scale]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, out, scale = '1'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const pages = [['index', 'trends/'], ['king', 'trends/king-2026-film/'], ['hindi', 'trends/hi-q19809/'], ['politics', 'trends/sheikh-hasina/'], ['all', 'trends/all/'], ['methodology', 'trends/methodology/']];
const b = await chromium.launch();
for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(scale) });
  const page = await ctx.newPage();
  for (const [name, path] of pages) {
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${out}/${name}-${tag}.png`, fullPage: name !== 'all' });
    if (name === 'index') await page.screenshot({ path: `${out}/${name}-${tag}-fold.png` });
  }
  await ctx.close();
}
await b.close();
console.log('done');
