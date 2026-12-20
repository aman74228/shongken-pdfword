// How large a file the page tools handle: merge two big PDFs, split every page, and draw pages.
// Usage: node tests/e2e/page-tools-size.mjs <baseUrl> [browser] fileA.pdf fileB.pdf
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');
const [base, which = 'chromium', a, b] = process.argv.slice(2);
const out = `tests/output/page-tools-size/${which}`;
mkdirSync(out, { recursive: true });
const browser = await { chromium, firefox, webkit }[which].launch();
const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const t = () => Date.now();
const dl = async (click) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 300000 }), click()]); return d.suggestedFilename(); };

await page.goto(base + 'merge-pdf/');
let t0 = t();
await page.locator('[data-empty] [data-input]').setInputFiles([a, b]);
await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].every((s) => !/Reading/.test(s.textContent)), null, { timeout: 300000 });
console.log('merge: files read', (t() - t0) / 1000, 's', (await page.locator('.item .state').allInnerTexts()).join(' | '));
t0 = t();
const name = await dl(() => page.getByRole('button', { name: 'Merge PDF' }).click());
console.log('merge: done', (t() - t0) / 1000, 's', name, await page.locator('[data-result]').innerText());

await page.goto(base + 'split-pdf/');
t0 = t();
await page.locator('[data-input]').setInputFiles(a);
await page.locator('.pg').first().waitFor({ timeout: 300000 });
console.log('split: opened', (t() - t0) / 1000, 's', await page.locator('[data-state]').innerText());
await page.getByLabel('Every page as its own PDF').check();
t0 = t();
await dl(() => page.getByRole('button', { name: 'Split PDF' }).click());
console.log('split: every page', (t() - t0) / 1000, 's', await page.locator('[data-result]').innerText());
await browser.close();
