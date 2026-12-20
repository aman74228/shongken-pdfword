// Converts the large files in tests/output/big/ one at a time and reports time and outcome.
// Usage: node tests/e2e/size-limit.mjs <baseUrl> [browser] [files...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const files = process.argv.slice(4);
mkdirSync('tests/output/big/out', { recursive: true });
const browser = await { chromium, firefox, webkit }[which].launch();
const context = await browser.newContext({ acceptDownloads: true });
for (const f of files) {
  const page = await context.newPage();
  page.on('download', (d) => d.saveAs(`tests/output/big/out/${d.suggestedFilename()}`));
  await page.goto(base + 'word-to-pdf/');
  await page.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 });
  await page.locator('[data-empty] [data-input]').setInputFiles(`tests/output/big/${f}`);
  await page.waitForFunction(() => document.querySelector('.item')?.dataset.status !== 'checking', null, { timeout: 60000 });
  const before = await page.locator('.item').getAttribute('data-status');
  let t = Date.now();
  if (before === 'ready') {
    await page.getByRole('button', { name: 'Convert to PDF' }).click();
    await page.waitForFunction(() => !['waiting', 'converting'].includes(document.querySelector('.item').dataset.status), null, { timeout: 900000 });
  }
  const s = await page.locator('.item').getAttribute('data-status');
  const text = (await page.locator('.item .state').innerText()).replace(/\s+/g, ' ');
  console.log(`${which} ${f}: ${s} in ${((Date.now() - t) / 1000).toFixed(1)} s — ${text}`);
  await page.close();
}
await browser.close();
