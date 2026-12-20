const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h, name] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const js = [];
    p.on('response', async (r) => { if (r.url().endsWith('.js') || r.url().endsWith('.mjs')) { try { js.push([r.url().split('/').pop(), (await r.body()).length]); } catch {} } });
    await p.goto('http://localhost:4321/shongken-pdfword/pdf-to-word/', { waitUntil: 'networkidle' });
    await p.screenshot({ path: `docs/phase-3/page-${name}.png` });
    const box = await p.locator('.tool-card .choose').boundingBox();
    console.log(name, 'choose button bottom', Math.round(box.y + box.height), 'of', h, 'JS before file:', js.map(([n, s]) => `${n} ${(s / 1024).toFixed(0)}KB`).join(', '));
    if (name === 'desktop') {
      await p.locator('[data-empty] [data-input]').setInputFiles(['tests/fixtures/pdf/resume.pdf', 'tests/fixtures/pdf/hindi-gujarati.pdf', 'tests/fixtures/pdf/scanned.pdf']);
      await p.waitForFunction(() => ![...document.querySelectorAll('.item')].some((i) => i.dataset.status === 'checking'));
      await p.getByRole('button', { name: 'Convert to Word' }).click();
      await p.waitForFunction(() => ![...document.querySelectorAll('.item')].some((i) => ['waiting', 'converting'].includes(i.dataset.status)));
      await p.waitForTimeout(600);
      await p.locator('.hero-tool').screenshot({ path: 'docs/phase-3/tool-done.png' });
    }
    await p.close();
  }
  await b.close();
})();
