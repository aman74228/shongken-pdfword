// Screenshots of the Word to PDF page in each state, at desktop and phone sizes.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4321/shongken-pdfword/';
(async () => {
  const b = await chromium.launch();
  for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, acceptDownloads: true });
    const p = await ctx.newPage();
    await p.goto(base + 'word-to-pdf/');
    await p.waitForFunction(() => self.crossOriginIsolated);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(4200);
    const box = await p.locator('[data-w2p]').boundingBox();
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(`${tag}: tool bottom ${Math.round(box.y + box.height)} / ${h}; sideways scroll ${over}`);
    await p.screenshot({ path: `docs/phase-2/${tag}-1-empty.png` });
    await p.locator('[data-empty] [data-input]').setInputFiles(['resume.docx', 'other-fonts.docx', 'locked.docx', 'corrupt.docx'].map((f) => 'tests/fixtures/' + f));
    await p.waitForTimeout(800);
    const card = p.locator('[data-w2p]');
    await card.screenshot({ path: `docs/phase-2/${tag}-2-selected.png` });
    await p.getByRole('button', { name: 'Convert to PDF' }).click();
    await p.waitForSelector('[data-status]:not([hidden])');
    await p.waitForTimeout(tag === 'desktop' ? 700 : 300);
    await card.screenshot({ path: `docs/phase-2/${tag}-3-working.png` });
    await p.waitForFunction(() => ![...document.querySelectorAll('.item')].some((i) => ['waiting', 'converting'].includes(i.dataset.status)), null, { timeout: 300000 });
    await p.waitForTimeout(2500);
    await card.screenshot({ path: `docs/phase-2/${tag}-4-done.png` });
    await p.screenshot({ path: `docs/phase-2/${tag}-page.png`, fullPage: true });
    await ctx.close();
  }
  await b.close();
})();
