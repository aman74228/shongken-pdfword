// Screenshots of the photo tool states. Pictures are drawn in the page (no real people).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2], out = process.argv[3];
const browser = await chromium.launch();
for (const [tag, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })).newPage();
  await page.goto(`${base}photo-tool/`);
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  const pics = await page.evaluate(async () => {
    const draw = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
      return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.92)); };
    return {
      photo: await draw(1500, 2000, (x, w, h) => { x.fillStyle = '#b9c6d3'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#3b4a6b'; x.beginPath(); x.ellipse(w/2, h*1.05, w*.42, h*.38, 0, 0, 7); x.fill();
        x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(w/2, h*.42, w*.17, h*.24, 0, 0, 7); x.fill();
        x.fillStyle = '#2b1d14'; x.beginPath(); x.ellipse(w/2, h*.24, w*.18, h*.09, 0, 0, 7); x.fill(); }),
      sign: await draw(1600, 600, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#efe6d2'); g.addColorStop(1, '#8a826f');
        x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#1b2a6b'; x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); x.moveTo(w*.2, h*.6);
        for (let t = .2; t <= .8; t += .02) x.lineTo(w*t, h*(.5+.15*Math.sin(t*30))); x.stroke(); }),
    };
  });
  const card = page.locator('[data-photo-tool]');
  const shot = (n, full = false) => (full ? card : page).screenshot({ path: `${out}/${tag}-${n}.png` });
  await shot('1-empty');
  await page.locator('[data-exam]').selectOption('neet-ug');
  await page.locator('[name="pt-upload"][value="neet-ug-photo"]').check({ force: true });
  await page.locator('[data-input]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(pics.photo) });
  await page.locator('[data-editor]').waitFor({ state: 'visible' });
  await card.scrollIntoViewIfNeeded(); await shot('2-photo-editor', true);
  await page.locator('[data-make]').click(); await page.locator('[data-result]').waitFor({ state: 'visible' });
  await shot('3-photo-result', true);
  await page.locator('[data-add]').click();
  await page.locator('[data-exam]').selectOption('sbi-clerk');
  await page.locator('[name="pt-upload"][value="sbi-clerk-signature"]').check({ force: true });
  await page.locator('[data-input]').setInputFiles({ name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(pics.sign) });
  await page.locator('[data-editor]').waitFor({ state: 'visible' }); await page.waitForTimeout(500);
  await shot('4-signature-editor', true);
  await page.locator('[name="pt-mode"][value="check"]').check({ force: true });
  await page.locator('[data-exam]').selectOption('ssc-cgl');
  await page.locator('[data-input]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(pics.photo) });
  await page.locator('[data-result]').waitFor({ state: 'visible' });
  await shot('5-check-result', true);
}
await browser.close();
