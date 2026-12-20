// Screenshots of the Phase 5 pages at phone and desktop widths, plus a check for sideways scrolling.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const pages = ['about/', 'privacy/', 'terms/', 'contact/', 'licenses/', 'nothing-here/'];
const b = await chromium.launch();
for (const w of [360, 390, 768, 1024, 1440]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const p of [...pages, '', 'merge-pdf/']) {
    await page.goto(base + p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) console.log(`OVERFLOW ${w}px ${p || 'home'}: ${over}px`);
    if (w === 390 || w === 1440) {
      const name = (p.replace(/\/$/, '') || 'home') + (w === 390 ? '-mobile' : '-desktop');
      if (pages.includes(p)) await page.screenshot({ path: `docs/phase-5/${name}.png`, fullPage: p !== 'licenses/' });
      if (p === '') await page.locator('footer').screenshot({ path: `docs/phase-5/footer-${w === 390 ? 'mobile' : 'desktop'}.png` });
    }
  }
  await ctx.close();
}
await b.close();
console.log('done');
