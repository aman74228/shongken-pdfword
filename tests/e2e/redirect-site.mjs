// Checks the github.io redirect build (scripts/make-redirect-site.mjs) in a real browser.
//   DOMAIN=https://shongken.com node scripts/make-redirect-site.mjs && node tests/e2e/redirect-site.mjs [browser]
// Serves dist-redirect/ under /shongken-pdfword/ like GitHub Pages (404.html for missing paths),
// answers the .com in the browser itself (no network), and checks where each old address lands.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
const pw = createRequire(import.meta.url)('playwright');
const DOMAIN = process.env.DOMAIN ?? 'https://shongken.com';
const dir = 'dist-redirect';
const server = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = u.pathname.startsWith('/shongken-pdfword/') ? join(dir, decodeURIComponent(u.pathname.slice(18))) : null;
  if (p && existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (p && existsSync(p)) { res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.txt') ? 'text/plain' : 'text/html' }); return res.end(readFileSync(p)); }
  res.writeHead(404, { 'content-type': 'text/html' }); res.end(readFileSync(join(dir, '404.html')));
}).listen(0);
const base = `http://localhost:${server.address().port}/shongken-pdfword/`;
const b = await pw[process.argv[2] ?? 'chromium'].launch();
const page = await b.newPage();
await page.route(`${DOMAIN}/**`, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>new site</p>' }));
const cases = [
  ['', `${DOMAIN}/`],
  ['merge-pdf/', `${DOMAIN}/merge-pdf/`],
  ['exam-photo-resizer/neet/?from=x#faq', `${DOMAIN}/exam-photo-resizer/neet/?from=x#faq`],
  ['trends/methodology/', `${DOMAIN}/trends/methodology/`],
  ['og/home.png', `${DOMAIN}/og/home.png`],
  ['no-such-page/deep?q=1', `${DOMAIN}/no-such-page/deep?q=1`],
];
let bad = 0;
for (const [from, want] of cases) {
  await page.goto(base + from);
  await page.waitForURL((u) => u.href.startsWith(DOMAIN), { timeout: 5000 }).catch(() => {});
  const ok = page.url() === want;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  /${from} -> ${page.url()}`);
}
// The old engine cache on github.io is removed before the visitor leaves.
await page.goto(base + 'robots.txt');
await page.evaluate(async () => { const c = await caches.open('lo-engine'); await c.put('/x', new Response('engine')); });
await page.goto(base + 'word-to-pdf/');
await page.waitForURL((u) => u.href.startsWith(DOMAIN), { timeout: 5000 });
await page.goto(base + 'robots.txt');
const left = await page.evaluate(() => caches.keys());
console.log(`${left.length ? 'FAIL' : 'ok  '}  old caches removed (${left.length} left)`);
if (left.length) bad++;
// Each page: canonical to the .com and noindex.
const html = readFileSync(join(dir, 'split-pdf/index.html'), 'utf8');
const tags = html.includes(`<link rel="canonical" href="${DOMAIN}/split-pdf/">`) && html.includes('<meta name="robots" content="noindex">');
console.log(`${tags ? 'ok  ' : 'FAIL'}  canonical and noindex on /split-pdf/`);
if (!tags) bad++;
await b.close(); server.close();
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
