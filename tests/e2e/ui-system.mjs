// UI refresh checks on the design system page (/design-system/), the homepage (Phase B),
// every page in the sitemap (Phase D) and the header on every kind of page.
// - Header menus: open by click and keyboard, close on Escape and outside click, focus returns; phone Menu.
// - axe (WCAG 2.0–2.2 AA) at 390 and 1440 px with menus, FAQ and details open.
// - Focus rings are purple (the accent) and at least 2 px.
// - Section rhythm: never two grey bands in a row. No sideways scroll at 360–1440 px.
// - Reduced motion: the fold does not move.
// - Visual checks: screenshots of the header menus, tool card states and result states are compared
//   with tests/visual/baseline/ (Chromium only; fonts render differently in other engines).
//   Run with --update to replace the baselines after an approved change.
// Usage: node tests/e2e/ui-system.mjs <base-url> [chromium|firefox|webkit] [--update]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require('playwright');
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd()] }), 'utf8');

const args = process.argv.slice(2);
const update = args.includes('--update');
const [baseArg, name = 'chromium'] = args.filter((a) => !a.startsWith('--'));
const base = (baseArg || 'http://localhost:4321/shongken-pdfword/').replace(/\/?$/, '/');
const pageUrl = base + 'design-system/';
const browser = await { chromium, firefox, webkit }[name].launch();
const shotsDir = 'tests/visual/baseline/';
const outDir = 'tests/output/visual/';
mkdirSync(outDir, { recursive: true });
let failures = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++; };

const axe = async (page, label) => {
  // Let fades finish first: mid-fade text is half transparent and reads as low contrast.
  // Capped at 1 s: Firefox never advances transitions inside closed <details>.
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1000))]));
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(() => window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
  for (const v of r.violations) console.log(`FAIL ${label}: ${v.id} – ${v.help} ${v.nodes[0]?.target}`);
  ok(r.violations.length === 0, `${label}: no axe problems`);
};

// Compare a screenshot with its baseline in the browser (share of pixels that differ clearly).
const compare = async (page, file, buf) => {
  const path = shotsDir + file;
  writeFileSync(outDir + file, buf);
  if (update || !existsSync(path)) { mkdirSync(shotsDir, { recursive: true }); writeFileSync(path, buf); console.log(`new  baseline ${file}`); return; }
  const base64 = readFileSync(path).toString('base64');
  const diff = await page.evaluate(async ([a, b]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    if (x.width !== y.width || x.height !== y.height) return { size: `${x.width}×${x.height} vs ${y.width}×${y.height}` };
    const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const p = px(x), q = px(y); let n = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 48) n++;
    return { share: n / (p.length / 4) };
  }, [buf.toString('base64'), base64]);
  if (diff.size) ok(false, `${file}: size changed (${diff.size})`);
  else ok(diff.share < 0.002, `${file}: matches the baseline (${(diff.share * 100).toFixed(3)}% of pixels differ)`);
};

// ---------------------------------------------------------------- desktop
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(pageUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  // Menus by mouse
  const pdfBtn = page.locator('button[aria-controls="menu-pdf"]');
  const photoBtn = page.locator('button[aria-controls="menu-photo"]');
  await pdfBtn.click();
  ok(await page.locator('#menu-pdf').isVisible(), 'PDF tools menu opens on click');
  ok((await page.locator('#menu-pdf a.nav-item').count()) === 8, 'PDF tools menu lists 8 tools, each a real link');
  ok((await page.locator('#menu-pdf .nav-item-icon svg').count()) === 8 && (await page.locator('#menu-pdf .nav-item-blurb').count()) === 8, 'every PDF tool has an icon and a one-line description');
  if (name === 'chromium') await compare(page, 'header-pdf-menu.png', await page.screenshot({ clip: { x: 0, y: 0, width: 900, height: 430 } }));
  await axe(page, 'desktop, PDF menu open');
  await page.mouse.click(1300, 700);
  ok(await page.locator('#menu-pdf').isHidden(), 'outside click closes the menu');

  await photoBtn.click();
  ok(await page.locator('#menu-photo').isVisible(), 'Photo tools menu opens');
  if (name === 'chromium') await compare(page, 'header-photo-menu.png', await page.screenshot({ clip: { x: 0, y: 0, width: 900, height: 660 } }));
  await page.keyboard.press('Escape');
  ok(await page.locator('#menu-photo').isHidden(), 'Escape closes the menu');
  ok(await photoBtn.evaluate((b) => b === document.activeElement), 'focus returns to the menu button after Escape');

  // Menus by keyboard
  await pdfBtn.focus();
  await page.keyboard.press('Enter');
  ok((await pdfBtn.getAttribute('aria-expanded')) === 'true', 'Enter opens the menu and sets aria-expanded');
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement?.closest('#menu-pdf') !== null), 'Tab moves into the open menu');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  ok(await page.locator('#menu-pdf').isHidden(), 'tabbing out of the menu closes it');

  // Focus ring: purple and at least 2 px
  await page.locator('.btn-primary').first().focus();
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { w: parseFloat(s.outlineWidth), c: s.outlineColor, style: s.outlineStyle }; });
  ok(ring.style !== 'none' && ring.w >= 2 && /110, 59, 234|6e3bea/i.test(ring.c), `focus ring is purple and ${ring.w}px (${ring.c})`);

  // Section rhythm
  const twoBands = await page.evaluate(() => [...document.querySelectorAll('main > .band')].some((b) => b.nextElementSibling?.classList.contains('band')));
  ok(!twoBands, 'never two grey bands in a row');

  // Reduced motion: the fold shows its last frame and does not move
  const moving = await page.evaluate(() => getComputedStyle(document.querySelector('.foldmark--play .turn')).animationName);
  ok(moving === 'none', 'reduced motion: the fold does not animate');

  // Open everything for axe
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await axe(page, 'desktop, FAQ and details open');

  // Tool card states and result states
  if (name === 'chromium') {
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = false)));
    await compare(page, 'tool-card-states.png', await page.locator('.states').screenshot());
    await compare(page, 'result-states.png', await page.locator('#spec').locator('xpath=ancestor::section').screenshot());
  }

  // Script before a file is chosen
  const js = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /\.m?js(\?|$)/.test(r.name)).reduce((a, r) => a + (r.encodedBodySize || 0), 0));
  ok(js < 100 * 1024, `JavaScript on the page: ${Math.round(js / 1024)} KB (limit 100 KB)`);
  await ctx.close();
}

// ---------------------------------------------------------------- widths
for (const w of [360, 390, 768, 1024, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(pageUrl, { waitUntil: 'networkidle' });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw <= w, `${w}px: no sideways scroll (${sw})`);
  await ctx.close();
}

// ---------------------------------------------------------------- phone
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(pageUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  ok(await page.locator('button[aria-controls="menu-pdf"]').isHidden(), 'phone: desktop menu buttons are hidden');
  const openBtn = page.locator('[data-menu-open]');
  await openBtn.click();
  ok(await page.locator('#site-menu').isVisible(), 'phone: Menu opens the full-screen list');
  ok((await page.locator('#site-menu a').count()) >= 8 + 5 + 8 + 1, 'phone: every menu link is in the list');
  ok(await page.locator('[data-menu-close]').evaluate((b) => b === document.activeElement), 'phone: focus moves to Close');
  ok(await page.locator('main').evaluate((m) => m.inert), 'phone: the page behind the list is out of reach');
  if (name === 'chromium') await compare(page, 'header-phone-menu.png', await page.screenshot());
  await axe(page, 'phone, menu open');
  await page.keyboard.press('Escape');
  ok(await page.locator('#site-menu').isHidden(), 'phone: Escape closes the list');
  ok(await openBtn.evaluate((b) => b === document.activeElement), 'phone: focus returns to Menu');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await axe(page, 'phone, FAQ and details open');
  await ctx.close();
}

// ---------------------------------------------------------------- homepage (Phase B)
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const box = await page.locator('#picker .choose').first().boundingBox();
  ok(box && box.y + box.height <= h, `home ${w}px: "Choose Word file" is in view without scrolling (bottom ${Math.round(box.y + box.height)} of ${h})`);
  const twoBands = await page.evaluate(() => [...document.querySelectorAll('main > .band')].some((b) => b.nextElementSibling?.classList.contains('band')));
  ok(!twoBands, `home ${w}px: never two grey bands in a row`);
  const dark = await page.evaluate(() => [...document.querySelectorAll('main section, header, footer')].filter((el) => {
    const m = getComputedStyle(el).backgroundColor.match(/\d+/g); if (!m || (m[3] !== undefined && +m[3] === 0)) return false;
    return (+m[0] + +m[1] + +m[2]) / 3 < 200;
  }).length);
  ok(dark === 0, `home ${w}px: no dark sections`);
  // The switch changes the card and the fold together
  await page.locator('#picker .switch label', { hasText: 'PDF to Word' }).click();
  ok(await page.locator('#picker label.choose.for-pdf').isVisible() && await page.locator('#picker label.choose.for-word').isHidden(), `home ${w}px: PDF to Word shows "Choose PDF file"`);
  ok(await page.locator('.hero-fold .foldmark.fold-pdf').isVisible() && await page.locator('.hero-fold .foldmark.fold-word').isHidden(), `home ${w}px: the fold turns the other way`);
  await page.locator('#picker .switch label', { hasText: 'Word to PDF' }).click();
  // Selected state
  await page.locator('#picker input[data-input="word"]').setInputFiles({ name: 'Report.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.alloc(2048) });
  ok((await page.locator('#picker [data-convert]').innerText()) === 'Convert to PDF' && await page.locator('#picker [data-convert]').evaluate((b) => b === document.activeElement), `home ${w}px: selected file shows "Convert to PDF", focused`);
  ok((await page.locator('#picker [data-remove]').getAttribute('aria-label')) === 'Remove Report.docx', `home ${w}px: Remove names the file`);
  if (name === 'chromium') await compare(page, `home-hero-${w}.png`, await page.locator('.hero').screenshot());
  await page.locator('#picker [data-remove]').click();
  ok(await page.locator('#picker .empty').isVisible(), `home ${w}px: Remove goes back to the empty card`);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await axe(page, `home ${w}px, FAQ open`);
  if (w === 1440) {
    const js = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /\.m?js(\?|$)/.test(r.name)).reduce((a, r) => a + (r.encodedBodySize || 0), 0));
    ok(js < 100 * 1024, `home: JavaScript before a file is chosen: ${Math.round(js / 1024)} KB (limit 100 KB)`);
  }
  await ctx.close();
}
for (const w of [360, 390, 768, 1024, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(sw <= w, `home ${w}px: no sideways scroll (${sw})`);
  await ctx.close();
}

// ---------------------------------------------------------------- every page (Phase D)
// Every page in the sitemap, plus the 404 and the engine lab: one design throughout.
{
  const xml = await (await fetch(base + 'sitemap.xml')).text();
  const slugs = [...xml.matchAll(/<loc>[^<]*?\/shongken-pdfword\/([^<]*)<\/loc>|<loc>https?:\/\/[^/]+\/([^<]*)<\/loc>/g)].map((m) => m[1] ?? m[2]);
  slugs.push('not-a-page/', 'word-to-pdf/lab/');
  ok(slugs.length > 30, `sitemap lists ${slugs.length - 2} pages`);
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const bad = [];
    for (const slug of slugs) {
      await page.goto(base + slug, { waitUntil: 'load' });
      // Word to PDF reloads itself once to turn on isolation; wait for that before reading the page.
      if (slug.startsWith('word-to-pdf')) await page.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 15000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        const out = [];
        const font = getComputedStyle(document.body).fontFamily;
        if (!/^"?Inter/.test(font)) out.push(`font ${font.split(',')[0]}`);
        const dark = [...document.querySelectorAll('body, main, main section, header, footer')].filter((el) => {
          const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g); if (!m || (m[3] !== undefined && +m[3] === 0)) return false;
          return (+m[0] + +m[1] + +m[2]) / 3 < 200;
        });
        if (dark.length) out.push(`dark ${dark[0].tagName.toLowerCase()}.${dark[0].className}`);
        if ([...document.querySelectorAll('main > .band')].some((b) => b.nextElementSibling?.classList.contains('band'))) out.push('two bands in a row');
        if ([...document.querySelectorAll('*')].some((el) => /gradient\(/.test(getComputedStyle(el).backgroundImage))) out.push('gradient');
        if (document.documentElement.scrollWidth > innerWidth) out.push(`sideways scroll ${document.documentElement.scrollWidth}`);
        // The tool comes first: the Choose button is in view without scrolling at 1440 × 900 and 390 × 844.
        const choose = [...document.querySelectorAll('.choose')].find((e) => e.offsetParent);
        if (choose && (innerWidth === 1440 || innerWidth === 390) && choose.getBoundingClientRect().bottom > innerHeight) out.push(`Choose button below the fold (${Math.round(choose.getBoundingClientRect().bottom)})`);
        if (!document.querySelector('.site-header') && !location.pathname.includes('/lab/')) out.push('no header');
        if (!document.querySelector('footer') && !location.pathname.includes('/lab/')) out.push('no footer');
        return out;
      });
      if (r.length) bad.push(`/${slug}: ${r.join(', ')}`);
    }
    for (const b of bad) console.log('FAIL ' + b);
    ok(bad.length === 0, `${w}px: all ${slugs.length} pages: Choose button in view, Inter, no dark sections or gradients, never two bands in a row, no sideways scroll`);
    await ctx.close();
  }
  // axe on the reading pages and the 404 (tool pages are covered by a11y.mjs and photo-a11y.mjs)
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    for (const slug of ['about/', 'privacy/', 'terms/', 'contact/', 'licenses/', 'not-a-page/']) {
      await page.goto(base + slug, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await axe(page, `/${slug} ${w}px`);
    }
    await ctx.close();
  }
}

// ---------------------------------------------------------------- the header on every kind of page

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  for (const slug of ['word-to-pdf/', 'merge-pdf/', 'exam-photo-resizer/neet/', 'privacy/', 'not-a-page/']) {
    await page.goto(base + slug, { waitUntil: 'networkidle' });
    const hd = await page.locator('.site-header').evaluate((el) => {
      const s = getComputedStyle(el), w = getComputedStyle(el.querySelector('.wordmark'));
      return { bg: s.backgroundColor, font: w.fontFamily, h: Math.round(el.getBoundingClientRect().height), pos: s.position };
    });
    ok(hd.bg === 'rgb(255, 255, 255)' && /^"?Inter/.test(hd.font) && hd.h === 65 && hd.pos === 'sticky', `/${slug}: new header, white, Inter, 65 px, sticky (${hd.bg}, ${hd.font.split(',')[0]}, ${hd.h}px)`);
  }
  await ctx.close();
}

await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
