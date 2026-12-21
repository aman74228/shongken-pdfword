// Screenshots of the photo tool for review. Pictures are drawn in the page (no real people).
// Usage: node tests/e2e/photo-shots.mjs <base-url> <out-dir>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2], out = process.argv[3];
const browser = await chromium.launch();

async function open(vp) {
  const page = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })).newPage();
  await page.goto(`${base}exam-photo-resizer/`);
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  const pics = await page.evaluate(async () => {
    const draw = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
      return new Promise((r) => c.toBlob(async (b) => r([...new Uint8Array(await b.arrayBuffer())]), 'image/jpeg', 0.92)); };
    const person = (x, w, h) => { x.fillStyle = '#b9c6d3'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#3b4a6b'; x.beginPath(); x.ellipse(w/2, h*1.05, w*.42, h*.38, 0, 0, 7); x.fill();
      x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(w/2, h*.42, w*.17, h*.24, 0, 0, 7); x.fill();
      x.fillStyle = '#2b1d14'; x.beginPath(); x.ellipse(w/2, h*.24, w*.18, h*.09, 0, 0, 7); x.fill(); };
    const sign = (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#efe6d2'); g.addColorStop(1, '#8a826f');
      x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#1b2a6b'; x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); x.moveTo(w*.2, h*.6);
      for (let t = .2; t <= .8; t += .02) x.lineTo(w*t, h*(.5+.15*Math.sin(t*30))); x.stroke(); };
    return { photo: await draw(1500, 2000, person), wide: await draw(3000, 2000, person), sign: await draw(1600, 600, sign) };
  });
  const file = (k) => ({ name: `${k}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(pics[k]) });
  const pick = async (exam, id) => { await page.locator('[data-exam]').selectOption(exam); if (id) await page.locator(`[name="pt-upload"][value="${id}"]`).check({ force: true }); };
  const makeAndAdd = async (exam, id, k) => {
    await pick(exam, id);
    await page.locator('[data-input]').setInputFiles(file(k));
    await page.locator('[data-editor]').waitFor({ state: 'visible' });
    await page.locator('[data-make]').click(); await page.locator('[data-result]').waitFor({ state: 'visible' });
    await page.locator('[data-add]').click();
  };
  return { page, file, pick, makeAndAdd };
}
const card = (page) => page.locator('[data-photo-tool]');

for (const [tag, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  // 1. First screen: header, collapsed rules card, upload area above the fold.
  let { page, file, pick, makeAndAdd } = await open(vp);
  await page.screenshot({ path: `${out}/${tag}-1-first-screen.png` });
  // 2. Details and sources open, on the SSC conflict.
  await pick('ssc-cgl');
  await page.screenshot({ path: `${out}/${tag}-2-conflict-collapsed.png` });
  await page.locator('[data-spec-toggle]').click();
  await page.locator('[data-spec]').screenshot({ path: `${out}/${tag}-3-details-open.png` });
  await page.locator('[data-spec-toggle]').click();
  // 4. Check my file: a landscape picture checked as a CUET photo → shape warning and Fix this file.
  await page.locator('[name="pt-mode"][value="check"]').check({ force: true });
  await pick('cuet-ug', 'cuet-ug-photo');
  await page.locator('[data-input]').setInputFiles(file('wide'));
  await page.locator('[data-result]').waitFor({ state: 'visible' });
  await page.locator('[data-result]').screenshot({ path: `${out}/${tag}-4-check-fix.png` });
  // 5. Fix this file → editor in Make my file.
  await page.locator('[data-fix]').click();
  await page.locator('[data-editor]').waitFor({ state: 'visible' }); await page.waitForTimeout(300);
  await card(page).screenshot({ path: `${out}/${tag}-5-fixed-in-editor.png` });
  await page.locator('[data-make]').click(); await page.locator('[data-result]').waitFor({ state: 'visible' });
  await page.locator('[data-add]').click();
  // 6. Your files grouped by exam.
  await makeAndAdd('cuet-ug', 'cuet-ug-signature', 'sign');
  await page.locator('[name="pt-mode"][value="make"]').check({ force: true });
  await makeAndAdd('sbi-clerk', 'sbi-clerk-photo', 'photo');
  await page.locator('[data-tray]').screenshot({ path: `${out}/${tag}-6-files-by-exam.png` });
  // 7. Footer: same Shongken footer as the PDF pages.
  if (tag === 'desktop') await page.locator('footer.site-footer').screenshot({ path: `${out}/${tag}-7-footer.png` });
  await page.context().close();
}
await browser.close();
