// Screenshots of the homepage at the brief's widths, and the picker-above-the-fold check.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4321/shongken-pdfword/';
const out = process.argv[3] || 'docs/phase-1';
const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]];
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.goto(base);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(4600); // let the fold play to the end
    const box = await p.locator('#picker').boundingBox();
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(`${w}x${h}: picker bottom ${Math.round(box.y + box.height)} / ${h} ${box.y + box.height <= h ? 'VISIBLE' : 'CUT OFF'}; sideways scroll: ${overflow}`);
    await p.screenshot({ path: `${out}/home-${w}x${h}.png` });
    if (w === 1440 || w === 390) {
      // Scroll through so every section's reveal plays, then come back up.
      const hgt = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < hgt; y += Math.round(h / 2)) { await p.evaluate((yy) => scrollTo(0, yy), y); await p.waitForTimeout(350); }
      await p.waitForTimeout(3800);
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    }
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/home-${w}-full.png`, fullPage: true });
    await p.close();
  }
  await b.close();
})();
