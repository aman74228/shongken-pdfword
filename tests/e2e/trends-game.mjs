// The Trends game and Trend Calls in a real browser. Build with TRENDS_GAME=true (and sample calls
// through TRENDS_CALLS_FILE) first. Plays a whole game by keyboard, checks the numbers are revealed
// and announced, the best score is kept in this browser only, the share picture is made, and axe.
// Usage: node tests/e2e/trends-game.mjs <base-url> [chromium|firefox|webkit] [--shots DIR]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const args = process.argv.slice(2);
const [base, browserName = 'chromium'] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots');
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const origin = new URL(base).origin;
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const b = await pw[browserName].launch();
const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
const page = await ctx.newPage();
const outside = [];
page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !/^(data|blob):/.test(u)) outside.push(u); });
const shot = async (n) => shots && page.screenshot({ path: `${shots}/${n}.png`, fullPage: true });
async function axe(label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  ok(r.violations.length === 0, `axe ${label}${r.violations.length ? ': ' + r.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ') : ''}`);
}

await page.goto(base + 'trends/', { waitUntil: 'networkidle' });
ok(await page.locator('a[href$="trends/game/"]').count() > 0, '/trends/ links to the game');
ok(await page.locator('a[href$="trends/calls/"]').count() > 0, '/trends/ links to Trend Calls');

await page.goto(base + 'trends/game/', { waitUntil: 'networkidle' });
ok((await page.content()).includes('Which was viewed more on Wikipedia in India this week?'), 'question names the source');
ok(!/\b(prize|reward|bet|wager|win money)\b/i.test(await page.locator('main').innerText()), 'no money words');
await shot('game-start');
await axe('game start');
const start = page.locator('[data-start]');
await start.focus();
await page.keyboard.press('Enter');
let right = 0;
for (let r = 1; r <= 10; r++) {
  ok(await page.locator('[data-round-no]').textContent() === `Round ${r} of 10`, `round ${r} shown`);
  if (r === 1) { await shot('game-round'); await axe('game round'); }
  // Tab from the question to the first choice, then Enter.
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.dataset.pick);
  if (r === 1) ok(focused === 'a', 'first choice reached by Tab');
  await page.keyboard.press(r % 2 ? 'Enter' : ' ');
  const live = await page.locator('[data-live]').textContent();
  ok(/^(Right\.|Not this time\.) .+ had [\d,]+ views, .+ had [\d,]+\.$/.test(live), `round ${r} announced`);
  if (live.startsWith('Right')) right++;
  const views = await page.locator('[data-views]').allTextContents();
  const n = views.map((v) => Number(v.replace(/\D/g, '')));
  ok(n.every((x) => x > 0) && Math.max(...n) / Math.min(...n) >= 1.2, `round ${r}: both numbers shown, not too close`);
  const more = await page.locator('[data-result="more"] [data-views]').textContent();
  ok(Number(more.replace(/\D/g, '')) === Math.max(...n), `round ${r}: the bigger number is marked`);
  if (r === 1) { await page.waitForTimeout(450); await shot('game-reveal'); await axe('game reveal'); }
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-next')), `round ${r}: focus on Next`);
  await page.keyboard.press('Enter');
}
const title = await page.locator('[data-end-title]').textContent();
ok(title === `${right} out of 10`, `score ${title} matches the answers (${right})`);
ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-end-title')), 'focus moves to the score');
const stored = await page.evaluate(() => JSON.stringify(localStorage));
ok(JSON.parse(stored)['shongken-trends-game'] === JSON.stringify({ score: right, streak: JSON.parse(JSON.parse(stored)['shongken-trends-game']).streak }), 'best score kept in this browser');
ok(Object.keys(JSON.parse(stored)).length === 1, 'nothing else stored');
await shot('game-end');
await axe('game end');
if (browserName === 'chromium') {
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-share]').click()]);
  const buf = readFileSync(await dl.path());
  ok(buf.subarray(1, 4).toString() === 'PNG' && buf.length > 10000, `share picture made (${(buf.length / 1024).toFixed(0)} KB)`);
  if (shots) (await import('node:fs')).writeFileSync(`${shots}/share-score.png`, buf);
}
await page.locator('[data-again]').click();
ok(await page.locator('[data-round-no]').textContent() === 'Round 1 of 10', 'play again starts a new game');
await page.reload({ waitUntil: 'networkidle' });
ok((await page.locator('[data-best]').textContent()).startsWith(`Your best: ${right} out of 10`), 'best score shown after reload');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'game: no sideways scroll at 390');

await page.goto(base + 'trends/calls/', { waitUntil: 'networkidle' });
const main = await page.locator('main').innerText();
ok(/Calls made\s*5/.test(main), 'scorecard counts 5 calls (one withdrawn)');
ok(main.indexOf('Open calls') < main.indexOf('Checked calls'), 'open calls first');
ok(main.includes('Wrong'), 'wrong calls stay visible');
ok(!main.includes('Sheikh Hasina'), 'withdrawn politics call not shown');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'calls: no sideways scroll at 390');
await shot('calls-phone');
await axe('calls phone');
await page.setViewportSize({ width: 1440, height: 900 });
await shot('calls-desktop');
await page.goto(base + 'trends/game/', { waitUntil: 'networkidle' });
await page.locator('[data-start]').click();
await page.locator('[data-pick="b"]').click();
await page.waitForTimeout(450);
await shot('game-desktop');
await axe('game desktop');
ok(outside.length === 0, `no requests to other sites${outside.length ? ': ' + outside.slice(0, 3).join(', ') : ''}`);
await b.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
