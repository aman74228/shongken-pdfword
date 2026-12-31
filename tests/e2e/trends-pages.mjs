// Trends pages in a real browser: filters by keyboard, PNG and CSV downloads (opened and checked),
// nothing requested from other sites, script size, and an axe scan at phone and desktop widths.
// Usage: node tests/e2e/trends-pages.mjs <base-url> [chromium|firefox|webkit] [trend-slug]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const [base, browserName = 'chromium', slug = 'king-2026-film'] = process.argv.slice(2);
const origin = new URL(base).origin;
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };

const b = await pw[browserName].launch();
const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const outside = [];
let jsBytes = 0;
page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url()); });
page.on('response', async (r) => { if (r.request().resourceType() === 'script') jsBytes += (await r.body().catch(() => Buffer.alloc(0))).length; });

async function axe(label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  ok(r.violations.length === 0, `axe ${label}${r.violations.length ? ': ' + r.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ') : ''}`);
}

// ---- /trends/
await page.goto(base + 'trends/', { waitUntil: 'networkidle' });
const inline = () => page.locator('script:not([src]):not([type="application/ld+json"]):not([type="application/json"])').evaluateAll((s) => s.reduce((n, x) => n + x.textContent.length, 0));
jsBytes += await inline();
ok(jsBytes < 100_000, `script on /trends/: ${(jsBytes / 1024).toFixed(1)} KB (under 100 KB)`);
const visibleCards = () => page.locator('.panel:not([hidden]) section.cat:not([hidden]) .tcard').count();
const all = await visibleCards();
ok(all > 0, `cards shown: ${all}`);
// Keyboard: tab to the "Sport" chip and press Space.
const sport = page.locator('[data-cat="sport"].chip');
await sport.focus();
await page.keyboard.press(' ');
ok(await sport.getAttribute('aria-pressed') === 'true', 'Sport chip pressed by keyboard');
const shownCats = await page.locator('.panel:not([hidden]) section.cat:not([hidden])').evaluateAll((s) => s.map((x) => x.dataset.cat));
ok(shownCats.every((c) => c === 'sport') || shownCats.length === 0, `only sport shown (${shownCats.join(',') || 'none'})`);
await page.locator('[data-cat="all"].chip').click();
// Source filter.
const options = await page.locator('[data-source-select] option').evaluateAll((o) => o.map((x) => x.value));
ok(options[0] === 'wiki-in', `India first (${options.length} sources)`);
if (options.includes('wiki-hi')) {
  await page.selectOption('[data-source-select]', 'wiki-hi');
  ok(await page.locator('.panel[data-source="wiki-hi"]').isVisible(), 'Hindi list shows');
  ok(!(await page.locator('.panel[data-source="wiki-in"]').isVisible()), 'India list hidden');
  await page.selectOption('[data-source-select]', 'wiki-in');
}
ok(!(await page.content()).includes('India searched'), 'never says "India searched"');
await axe('/trends/ desktop');
await page.setViewportSize({ width: 390, height: 844 });
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scroll at 390');
ok(await page.locator('.tcard').first().evaluate((e) => e.getBoundingClientRect().top < 844), 'first topic visible without scrolling on a phone');
await axe('/trends/ phone');

// ---- one trend page
await page.setViewportSize({ width: 1440, height: 900 });
jsBytes = 0;
await page.goto(base + `trends/${slug}/`, { waitUntil: 'networkidle' });
jsBytes += await inline();
ok(jsBytes < 100_000, `script on the trend page: ${(jsBytes / 1024).toFixed(1)} KB`);
ok(await page.locator('meta[name="robots"][content*="noindex"]').count() === 1, 'trend page without a note is noindex');
const lds = await page.locator('script[type="application/ld+json"]').allTextContents();
ok(lds.some((t) => t.includes('BreadcrumbList')), 'BreadcrumbList structured data');
const [png] = await Promise.all([page.waitForEvent('download'), page.locator('[data-png]').click()]);
const pngBuf = readFileSync(await png.path());
if (process.env.SAVE_PNG) (await import('node:fs')).writeFileSync(process.env.SAVE_PNG, pngBuf);
ok(pngBuf.subarray(1, 4).toString() === 'PNG' && pngBuf.length > 20000, `PNG downloaded (${png.suggestedFilename()}, ${(pngBuf.length / 1024).toFixed(0)} KB)`);
const csvHref = await page.locator('a[href$=".csv"]').getAttribute('href');
const csv = await (await page.request.get(new URL(csvHref, page.url()).href)).text();
ok(csv.startsWith('# Source: Shongken Trends, data from') && /\ndate,views\n\d{4}-/.test(csv), 'CSV has the source stamp and daily rows');
await page.locator('.numbers summary').click();
ok(await page.locator('.numbers tbody tr').count() > 7, 'numbers table opens');
await axe('trend page desktop');
await page.setViewportSize({ width: 390, height: 844 });
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'trend page: no sideways scroll at 390');
await axe('trend page phone');
if (browserName === 'chromium') {
  await page.goto(base + `trends/${slug}/`, { waitUntil: 'networkidle' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('[data-copy]').click();
  await page.waitForFunction(() => document.querySelector('[data-copied]')?.textContent, null, { timeout: 5000 }).catch(() => {});
  const said = await page.locator('[data-copied]').textContent();
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(said === 'Copied.' && clip.startsWith('Shongken Trends'), `citation copied (${said})`);
}

// ---- full list and method
for (const p of ['trends/all/', 'trends/methodology/']) {
  await page.goto(base + p, { waitUntil: 'networkidle' });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), `${p}: no sideways scroll at 390`);
  await axe(p);
}
ok(outside.length === 0, `no requests to other sites${outside.length ? ': ' + outside.slice(0, 3).join(', ') : ''}`);
await b.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
