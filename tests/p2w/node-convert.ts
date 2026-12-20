// Converts PDFs to Word in Node (no pictures), for quick checks of the layout code.
// Usage: node tests/p2w/node-convert.mjs out-dir file.pdf [password]
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { extract } from '../../src/pdf/pdf2word/extract';
import { layout } from '../../src/pdf/pdf2word/layout';
import { buildDocx } from '../../src/pdf/pdf2word/build';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../output/pdf.worker.legacy.mjs', import.meta.url).href;
const [out, ...files] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const f of files) {
  const t = Date.now();
  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(f)), isEvalSupported: false, fontExtraProperties: true, password: process.env.PW }).promise;
  } catch (e) { console.log(f, 'OPEN FAILED', (e as Error).name, (e as { code?: number }).code ?? ''); continue; }
  const r = await extract(pdfjs, pdf);
  const m = layout(r.doc, r.notes);
  const buf = await buildDocx(m);
  const name = join(out, basename(f).replace(/\.pdf$/i, '.docx'));
  writeFileSync(name, Buffer.from(buf));
  console.log(name, `${Date.now() - t}ms`, 'notes:', [...m.notes].join(',') || '-', 'scanned:', r.scannedPages.join(','), 'chars:', r.textChars);
}
