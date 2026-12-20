// Screenshots for the Phase 4 report, plus two checks on every page tool: the file picker is fully
// visible without scrolling at 1440x900 and 390x844, and how much JavaScript loads before a file is chosen.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const slugs = ['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf', 'jpg-to-pdf', 'pdf-to-jpg'];
const b = await chromium.launch();
for (const [label, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  const ctx = await b.newContext({ ...opts, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const s of slugs) {
    let js = 0;
    const onResp = async (r) => { if (/\.m?js($|\?)/.test(r.url())) { try { js += (await r.body()).length; } catch {} } };
    page.on('response', onResp);
    await page.goto(base + s + '/', { waitUntil: 'networkidle' });
    page.off('response', onResp);
    const box = await page.locator('.choose').first().boundingBox();
    const vh = opts.viewport.height;
    console.log(`${label} ${s}: picker button bottom ${Math.round(box.y + box.height)} of ${vh} ${box.y + box.height <= vh ? 'OK' : 'BELOW FOLD'}; JS ${(js / 1024).toFixed(1)} KB (uncompressed)`);
  }
  // Working states
  await page.goto(base + 'organize-pdf/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/long-report.pdf');
  await page.locator('.pg').nth(5).locator('canvas').waitFor();
  await page.getByRole('button', { name: 'Turn page 3 right' }).click();
  await page.getByRole('button', { name: 'Move page 1 later' }).click();
  await page.waitForTimeout(400);
  await page.locator('.tool-card').screenshot({ path: `docs/phase-4/organize-${label}.png` });
  await page.goto(base + 'merge-pdf/');
  await page.locator('[data-empty] [data-input]').setInputFiles(['tests/fixtures/pdf/resume.pdf', 'tests/fixtures/pdf/long-report.pdf', 'tests/fixtures/pdf/images-landscape.pdf']);
  await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => /page/.test(s.textContent)));
  await page.locator('.tool-card').screenshot({ path: `docs/phase-4/merge-${label}.png` });
  await page.goto(base + 'split-pdf/');
  await page.locator('[data-input]').setInputFiles('tests/fixtures/pdf/long-report.pdf');
  await page.locator('.pg').nth(5).locator('canvas').waitFor();
  await page.locator('[data-ranges]').fill('2-4, 7');
  await page.waitForTimeout(300);
  await page.locator('.tool-card').screenshot({ path: `docs/phase-4/split-${label}.png` });
  await page.goto(base + 'jpg-to-pdf/');
  await page.screenshot({ path: `docs/phase-4/jpg-to-pdf-page-${label}.png` });
  await page.goto(base);
  await page.locator('#tools').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.locator('#tools').screenshot({ path: `docs/phase-4/home-tools-${label}.png` });
  await ctx.close();
}
await b.close();
