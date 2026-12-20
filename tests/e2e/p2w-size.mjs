// Times PDF to Word on big files, one at a time, to set the size limit from real runs.
// Usage: node tests/e2e/p2w-size.mjs <baseUrl> <browser> file.pdf...
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');
const [base, which, ...files] = process.argv.slice(2);
for (const f of files) {
  const browser = await { chromium, firefox, webkit }[which].launch();
  const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(base + 'pdf-to-word/');
  await page.locator('[data-empty] [data-input]').setInputFiles(f);
  await page.waitForFunction(() => document.querySelector('.item')?.dataset.status !== 'checking', null, { timeout: 300000 });
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Convert to Word' }).click().catch(() => {});
  await page.waitForFunction(() => !['waiting', 'converting'].includes(document.querySelector('.item')?.dataset.status), null, { timeout: 900000 }).catch(() => {});
  const st = await page.locator('.item').getAttribute('data-status');
  const text = (await page.locator('.item').innerText()).replace(/\s+/g, ' ').slice(0, 110);
  console.log(`${f.split('/').pop()} (${(statSync(f).size / 1048576).toFixed(0)} MB): ${st} in ${((Date.now() - t0) / 1000).toFixed(1)} s — ${text}`);
  await browser.close();
}
