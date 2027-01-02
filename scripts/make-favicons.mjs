// Makes the icon set from the Shongken logo (public/brand/shongken-logo.svg, Aman's file, not redrawn):
//   public/favicon.svg            the colour SVG itself (copied)
//   public/favicon.ico            16, 32 and 48 px, logo on transparent
//   public/apple-touch-icon.png   180 px, logo centred on white, about 18% padding
//   public/icon-192.png, icon-512.png   web manifest, same look as the Apple icon
//   public/icon-maskable-512.png  logo inside the central 60% safe zone, on white
//   public/brand/logo-512.png     for JSON-LD and social use, on white
// Run after changing the logo: node scripts/make-favicons.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SRC = 'public/brand/shongken-logo.svg';
copyFileSync(SRC, 'public/favicon.svg');
const src = `data:image/svg+xml;base64,${readFileSync(SRC).toString('base64')}`;
const b = await chromium.launch();
const page = await b.newPage();

/** A square PNG: the logo's height is size × (1 − 2 × pad), centred; bg null = transparent. */
async function png(size, { pad = 0, bg = null } = {}) {
  const b64 = await page.evaluate(async ({ src, size, pad, bg }) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, size, size); }
    const h = size * (1 - 2 * pad), w = h * (100 / 120); // the logo is 100 × 120
    g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, { src, size, pad, bg });
  return Buffer.from(b64, 'base64');
}
const white = '#FFFFFF';
writeFileSync('public/apple-touch-icon.png', await png(180, { pad: 0.18, bg: white }));
writeFileSync('public/icon-192.png', await png(192, { pad: 0.18, bg: white }));
writeFileSync('public/icon-512.png', await png(512, { pad: 0.18, bg: white }));
writeFileSync('public/icon-maskable-512.png', await png(512, { pad: 0.2, bg: white })); // 60% box in the middle
writeFileSync('public/brand/logo-512.png', await png(512, { pad: 0.08, bg: white }));
// .ico with PNG images inside (supported by every current browser).
const sizes = [16, 32, 48];
const data = await Promise.all(sizes.map((s) => png(s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(data[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += data[i].length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...data]));
await b.close();
console.log('icons written');
