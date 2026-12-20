// A Word file chosen on the homepage carries over to /word-to-pdf/, converts, and is removed from storage.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const b = await chromium.launch();
const ctx = await b.newContext({ acceptDownloads: true });
const p = await ctx.newPage();
let downloaded = null;
p.on('download', (d) => (downloaded = d.suggestedFilename()));
await p.goto(base);
await p.locator('#picker input[data-input="word"]').setInputFiles('tests/fixtures/invoice-inr.docx');
await p.getByRole('button', { name: 'Convert to PDF' }).click();
await p.waitForURL(/word-to-pdf/);
await p.waitForFunction(() => document.querySelector('.item')?.dataset.status === 'done', null, { timeout: 300000 });
await p.waitForTimeout(500);
const left = await p.evaluate(() => new Promise((r) => {
  const req = indexedDB.open('shongken-handoff', 1);
  req.onsuccess = () => { const g = req.result.transaction('files').objectStore('files').count(); g.onsuccess = () => r(g.result); };
}));
console.log(downloaded === 'invoice-inr.pdf' ? 'PASS  homepage file converted on the tool page' : 'FAIL  handoff: ' + downloaded);
console.log(left === 0 ? 'PASS  stored copy deleted after reading' : 'FAIL  stored copy left: ' + left);
console.log('URL after:', p.url());
await b.close();

// The same for a PDF chosen on the homepage in PDF to Word mode.
{
  const b2 = await chromium.launch();
  const ctx2 = await b2.newContext({ acceptDownloads: true });
  const q = await ctx2.newPage();
  let got = null;
  q.on('download', (d) => (got = d.suggestedFilename()));
  await q.goto(base);
  await q.locator('#picker .switch label', { hasText: 'PDF to Word' }).click();
  await q.locator('#picker input[data-input="pdf"]').setInputFiles('tests/fixtures/pdf/invoice-inr.pdf');
  await q.locator('#picker [data-convert]').click();
  await q.waitForURL(/pdf-to-word/);
  await q.waitForFunction(() => document.querySelector('.item')?.dataset.status === 'done', null, { timeout: 120000 });
  await q.waitForTimeout(500);
  console.log(got === 'invoice-inr.docx' ? 'PASS  homepage PDF converted on the PDF to Word page' : 'FAIL  PDF handoff: ' + got);
  await b2.close();
}
