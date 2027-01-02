// The homepage's proof line: "Load the exam photo resizer, turn off your internet, and it still works."
// Loads the page, cuts the network, then makes a photo and a signature and checks the files.
// Every request made while offline is listed; the test fails if any of them was needed.
// Usage: node tests/e2e/offline.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const browser = await { chromium, firefox, webkit }[name].launch();
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };

// The page the homepage names, read from the homepage itself so the two cannot drift apart.
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: 'networkidle' });
const proof = page.locator('.proof');
const proofText = (await proof.textContent()).replace(/\s+/g, ' ').trim();
const target = new URL(await proof.locator('a').getAttribute('href'), base).href;
ok(/turn off your internet, and it still works/.test(proofText), `proof line: "${proofText}"`);

await page.goto(target, { waitUntil: 'networkidle' });
// Test pictures, drawn in the page before going offline (no files from the repo).
const pics = await page.evaluate(() => {
  const draw = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); return c.toDataURL('image/jpeg', 0.92).split(',')[1]; };
  return {
    photo: draw(1200, 1500, (g, w, h) => { g.fillStyle = '#dfe6ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#c99a7a'; g.beginPath(); g.ellipse(w / 2, h * 0.42, w * 0.2, h * 0.2, 0, 0, 7); g.fill(); g.fillStyle = '#334'; g.fillRect(w * 0.2, h * 0.7, w * 0.6, h * 0.3); }),
    sign: draw(1600, 700, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#123'; g.lineWidth = 10; g.beginPath(); g.moveTo(150, 450); g.bezierCurveTo(400, 100, 600, 600, 900, 300); g.bezierCurveTo(1100, 150, 1300, 500, 1450, 350); g.stroke(); }),
  };
});

const offlineRequests = [];
page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) offlineRequests.push(r.url()); });
if (name === 'webkit') {
  // Playwright's offline switch in WebKit also stops setInputFiles from reading the test file
  // ("NotReadableError"), which a real Safari in airplane mode does not. So here every request is
  // refused instead: the same test of "needs nothing from the internet".
  await ctx.route('**/*', (r) => (/^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort('internetdisconnected')));
  ok(true, 'every network request is refused from now on');
} else {
  await ctx.setOffline(true);
  ok(await page.evaluate(() => !navigator.onLine), 'the browser reports it is offline');
}

for (const [upload, pic] of [['photo', pics.photo], ['signature', pics.sign]]) {
  const id = await page.evaluate((u) => [...document.querySelectorAll('[name="pt-upload"]')].find((r) => r.nextElementSibling?.textContent === (u === 'photo' ? 'Photo' : 'Signature'))?.value, upload);
  if (id) await page.locator(`[name="pt-upload"][value="${id}"]`).check({ force: true });
  const kbText = await page.locator('[data-spec]').innerText();
  await page.locator('[data-input]').setInputFiles({ name: `${upload}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(pic, 'base64') });
  await page.locator('[data-editor]').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('[data-make]').click();
  await page.locator('[data-result]').waitFor({ state: 'visible', timeout: 60000 });
  const href = await page.locator('[data-download]').getAttribute('href');
  const bytes = await page.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], href);
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-download]').click()]);
  const tone = await page.locator('[data-verdict]').getAttribute('data-tone').catch(() => null);
  ok(isJpeg && bytes.length > 1000 && !!dl.suggestedFilename(), `offline: made the ${upload} (${(bytes.length / 1024).toFixed(1)} KB, ${dl.suggestedFilename()}, check: ${tone ?? 'n/a'})`);
  ok(tone !== 'fail', `offline: the ${upload} passes its own checks (${kbText.split('\n')[0]})`);
  await page.locator('[data-again]').click();
}
const needed = offlineRequests.filter((u) => !/favicon/.test(u));
ok(needed.length === 0, `requests while offline: ${needed.length ? needed.join(', ') : 'none'}`);

await browser.close();
console.log(failures ? `\n${failures} failed` : '\nAll passed');
process.exit(failures ? 1 : 0);
