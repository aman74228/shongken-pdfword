// The shared header on every kind of page: desktop menus by mouse and keyboard, Escape and
// outside click, the phone "Menu" list, real links in the HTML, and axe on the open states.
// Usage: node tests/e2e/header.mjs <base-url> [chromium|firefox|webkit]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd()] }), 'utf8');

const base = (process.argv[2] || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const name = process.argv[3] || 'chromium';
const browser = await { chromium, firefox, webkit }[name].launch();
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };
const isMac = name === 'webkit';

const PAGES = ['', 'word-to-pdf/', 'merge-pdf/', 'exam-photo-resizer/neet/', 'passport-size-photo/', 'privacy/', 'licenses/', 'nope-404/'];
const axe = async (page, label) => {
  // Let fades finish first: mid-fade text is half transparent and reads as low contrast.
  // Capped at 1 s: Firefox never advances transitions inside closed <details>.
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1000))]));
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(() => window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
  for (const v of r.violations) console.log(`FAIL ${label}: ${v.id} – ${v.help} ${v.nodes[0]?.target}`);
  ok(r.violations.length === 0, `${label}: no axe problems`);
};

// ---------------------------------------------------------------- desktop
{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  for (const path of PAGES) {
    // The HTML as served, before any script runs (what a search engine reads).
    const html = await (await page.request.get(base + path)).text();
    await page.goto(base + path);
    // /word-to-pdf/ reloads itself once to turn on cross-origin isolation (coi-serviceworker).
    if (path.startsWith('word-to-pdf')) await page.waitForFunction(() => window.crossOriginIsolated, null, { timeout: 15000 }).catch(() => {});
    await page.waitForLoadState('load');
    const hrefs = await page.locator('[data-header] a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    ok(hrefs.length >= 23, `${path || 'home'}: header has ${hrefs.length} real links`);
    ok(/menu-photo[\s\S]*exam-photo-resizer\/neet\//.test(html), `${path || 'home'}: menu links are in the HTML at load`);
    ok(!(await page.locator('[data-header] a', { hasText: /^Privacy$/ }).count()), `${path || 'home'}: no Privacy link in the header`);
    ok(await page.locator('footer a', { hasText: 'Privacy' }).count() > 0, `${path || 'home'}: Privacy is in the footer`);
  }

  await page.goto(base + 'merge-pdf/');
  const pdfT = page.locator('[aria-controls="menu-pdf"]');
  const photoT = page.locator('[aria-controls="menu-photo"]');
  ok(await page.locator('#menu-pdf').isHidden(), 'menus start closed');
  await pdfT.click();
  ok(await page.locator('#menu-pdf').isVisible() && (await pdfT.getAttribute('aria-expanded')) === 'true', 'click opens PDF tools, aria-expanded true');
  ok(await page.locator('#menu-pdf a').count() === 8, 'PDF tools lists 8 tools');
  ok((await page.locator('#menu-pdf a[aria-current="page"] .nav-item-name').innerText()) === 'Merge PDF', 'the current page is marked');
  await photoT.click();
  ok(await page.locator('#menu-pdf').isHidden() && await page.locator('#menu-photo').isVisible(), 'opening Photo tools closes PDF tools');
  ok(await page.locator('#menu-photo a').count() === 13, 'Photo tools lists 5 tools and 8 popular');
  await axe(page, 'desktop, Photo tools open');
  await page.mouse.click(640, 700);
  ok(await page.locator('#menu-photo').isHidden(), 'a click outside closes it');

  // Keyboard: Tab to the trigger, Enter opens, Tab reaches the links, Escape closes and returns focus.
  await page.goto(base + 'merge-pdf/');
  await page.locator('[data-header] .wordmark').first().focus();
  await page.keyboard.press(isMac ? 'Alt+Tab' : 'Tab');
  ok(await pdfT.evaluate((el) => el === document.activeElement), 'Tab reaches PDF tools');
  await page.keyboard.press('Enter');
  ok(await page.locator('#menu-pdf').isVisible(), 'Enter opens it');
  await page.keyboard.press(isMac ? 'Alt+Tab' : 'Tab');
  ok(await page.evaluate(() => document.activeElement?.closest('#menu-pdf') !== null), 'Tab moves into its links');
  await page.keyboard.press('Escape');
  ok(await page.locator('#menu-pdf').isHidden() && await pdfT.evaluate((el) => el === document.activeElement), 'Escape closes it and focus returns to the button');
  await photoT.focus(); await page.keyboard.press('Space');
  ok(await page.locator('#menu-photo').isVisible(), 'Space opens Photo tools');
  for (let i = 0; i < 14; i++) await page.keyboard.press(isMac ? 'Alt+Tab' : 'Tab');
  ok(await page.locator('#menu-photo').isHidden(), 'tabbing past the last link closes it');

  await page.goto(base + 'exam-photo-resizer/neet/');
  await page.locator('[data-header] a', { hasText: 'Questions' }).click();
  await page.waitForURL(/\/questions\/$/);
  ok(await page.locator('h1').textContent() === 'Questions', 'Questions opens the questions page');
  ok(await page.locator('[data-header] a', { hasText: 'Questions' }).getAttribute('aria-current') === 'page', 'on the questions page, Questions is marked as the current page');
  ok(await page.locator('.menu-btn').isHidden(), 'no Menu button on desktop');
}

// ---------------------------------------------------------------- phone
{
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: name !== 'firefox' })).newPage();
  for (const path of ['', 'exam-photo-resizer/neet/', 'word-to-pdf/']) {
    await page.goto(base + path);
    if (path.startsWith('word-to-pdf')) await page.waitForFunction(() => window.crossOriginIsolated, null, { timeout: 15000 }).catch(() => {});
    ok(await page.locator('.menu-btn').isVisible() && await page.locator('[aria-controls="menu-pdf"]').isHidden(), `phone ${path || 'home'}: one Menu button, no dropdowns`);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 390, `phone ${path || 'home'}: nothing wider than the screen (${w})`);
  }
  await page.goto(base + 'exam-photo-resizer/neet/');
  const btn = page.locator('.menu-btn');
  await btn.click();
  const menu = page.locator('#site-menu');
  const box = await menu.boundingBox();
  ok(box && box.width >= 389 && box.height >= 843, 'Menu opens a full-screen list');
  ok((await btn.getAttribute('aria-expanded')) === 'true', 'Menu button says expanded');
  ok(await page.locator('.close-btn').evaluate((el) => el === document.activeElement), 'focus moves to Close');
  ok(await page.locator('#site-menu a:visible').count() === 24, 'all 24 links show in the list (with Trends)');
  ok(await page.locator('main').evaluate((el) => el.inert), 'the page behind is out of reach');
  await axe(page, 'phone, menu open');
  await page.keyboard.press('Escape');
  ok(await menu.isHidden() && await btn.evaluate((el) => el === document.activeElement), 'Escape closes it and focus returns to Menu');
  ok(!(await page.locator('main').evaluate((el) => el.inert)), 'the page is back in reach');
  await btn.click(); await page.locator('.close-btn').click();
  ok(await menu.isHidden(), 'Close closes it');
  await btn.click(); await page.locator('#site-menu a', { hasText: 'Questions' }).click();
  await page.waitForURL(/\/questions\/$/);
  ok(await page.locator('#site-menu').isHidden(), 'Questions in the list opens the questions page');
  await page.goBack();
  await btn.click(); await page.locator('#site-menu a', { hasText: 'Passport size photo' }).click();
  await page.waitForURL(/passport-size-photo/);
  ok(true, 'a link in the list opens its page');
}

await browser.close();
console.log(failures ? `\n${failures} failed (${name})` : `\nAll passed (${name})`);
process.exit(failures ? 1 : 0);
