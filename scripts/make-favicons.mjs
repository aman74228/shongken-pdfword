// Makes the favicon set from public/favicon.svg (a plain letter S in Inter): favicon.ico
// (16, 32, 48), apple-touch-icon.png (180), icon-192.png and icon-512.png for the web manifest.
// Run after changing favicon.svg: node scripts/make-favicons.mjs
// Each icon is drawn at 512 px and shrunk in the page, because Chromium cannot lay out a 16 px page.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const svg = readFileSync('public/favicon.svg', 'utf8');
const b = await chromium.launch();
const page = await b.newPage();
await page.setViewportSize({ width: 600, height: 600 });
async function png(size, pad = 0) {
  // Apple and Android icons get a full square (they round the corners themselves).
  const body = pad ? svg.replace(/rx="[\d.]+"/, 'rx="0"') : svg;
  const src = `data:image/svg+xml;base64,${Buffer.from(body).toString('base64')}`;
  const b64 = await page.evaluate(async ({ src, size }) => {
    const img = new Image(); img.src = src; await img.decode();
    const big = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    big.getContext('2d').drawImage(img, 0, 0, 512, 512);
    // Halve step by step for a clean small icon.
    let c = big;
    while (c.width / 2 >= size) {
      const n = Object.assign(document.createElement('canvas'), { width: c.width / 2, height: c.height / 2 });
      const g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height); c = n;
    }
    const out = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, size, size);
    return out.toDataURL('image/png').split(',')[1];
  }, { src, size });
  return Buffer.from(b64, 'base64');
}
writeFileSync('public/apple-touch-icon.png', await png(180, 1));
writeFileSync('public/icon-192.png', await png(192, 1));
writeFileSync('public/icon-512.png', await png(512, 1));
// .ico with PNG images inside (supported by every current browser).
const imgs = [16, 32, 48];
const data = await Promise.all(imgs.map((s) => png(s)));
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach((s, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(data[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += data[i].length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...data]));
await b.close();
console.log('favicons written');
