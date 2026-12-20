// Large Word files for finding the real size limit. Written to tests/output/big/ (not committed).
// Each image is random noise, so it does not compress: the file size is close to the target.
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { Document, ImageRun, Packer, Paragraph, TextRun, PageBreak } from 'docx';

const out = 'tests/output/big';
mkdirSync(out, { recursive: true });

function noisePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  const noise = randomBytes(w * 3 * h);
  for (let y = 0; y < h; y++) noise.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const mb of (process.env.SIZES ?? '25,50,100').split(',').map(Number)) {
  const img = noisePng(1000, 1000); // about 3 MB each
  const n = Math.round((mb * 1024 * 1024) / img.length);
  const children = [];
  for (let i = 0; i < n; i++) {
    children.push(new Paragraph({ children: [new TextRun(`Photo ${i + 1} of ${n}`)] }));
    children.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: noisePng(1000, 1000), transformation: { width: 400, height: 400 } })] }));
  }
  writeFileSync(`${out}/photos-${mb}mb.docx`, await Packer.toBuffer(new Document({ sections: [{ children }] })));
  console.log(`photos-${mb}mb.docx: ${n} images`);
}

// A long text document: 600 pages.
const para = 'This is a long report used to test how the converter copes with many pages. '.repeat(8);
const children = [];
for (let i = 1; i <= 600; i++) {
  children.push(new Paragraph({ children: [new TextRun({ text: `Section ${i}`, bold: true })] }));
  for (let j = 0; j < 4; j++) children.push(new Paragraph(para));
  children.push(new Paragraph({ children: [new PageBreak()] }));
}
writeFileSync(`${out}/text-600-pages.docx`, await Packer.toBuffer(new Document({ sections: [{ children }] })));
console.log('text-600-pages.docx');
