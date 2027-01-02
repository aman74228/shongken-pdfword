# Homepage redesign: report (Phases A to C)

Brief: `shongken-homepage-brief.md` (Aman, 1 Jan 2027). Branch `trends`. Checked 2 January 2027.

## What changed

- **Homepage** (`src/pages/index.astro`): hero with search and 6 chips, "Pick a tool" (6 cards plus plain links to the other 10 tools), "Resize for your exam" (12 exam chips), "What India is reading this week" (top 3 safe rises), "Your files stay on your device", 5 questions. The old file picker, fold animation and "Three steps" section are gone (Aman's choice).
- **Search**: every tool, photo page and exam preset, built from the site's own data at build time (`src/brand/search-index.ts`), matched by plain TypeScript (`src/brand/search.ts`). The list is 5.7 KB, inside the page. Arrow keys, Enter, Escape and "/" work, and when nothing matches it says "We don’t have that yet." with the 3 main tools.
- **"What next?"** replaces "Related tools" on every tool, photo and trend page. It comes from one rules file, `src/brand/what-next.ts`. An exam page links to its own signature (`#signature` opens it).
- **Links are real**: `src/brand/home.ts` and `what-next.ts` stop the build if they point at a page that does not exist.

Decisions (Aman, Phase A): 6 cards plus links; "SBI photo" chip instead of "SSC photo" (SSC takes the photo live); drop the file picker and fold; "What next?" replaces Related.

## Checks

| Check | Result |
|---|---|
| Lighthouse, phone settings, .com build (`wrangler pages dev`) | 100 / 100 / 100 / 100 on home, Word to PDF, SBI Clerk (reports in `lighthouse/`) |
| LCP / CLS / TBT | 1.0–1.1 s / 0 / 0 ms on all three |
| Layout shift while typing in search | 0 (`home-search.mjs`) |
| First screen on phones | 375 × 667: chips end at 537 px; iPhone 15: 537 of 659; Pixel 7: 494 of 839 |
| Brief's test searches | "sbi" → SBI Clerk · "signature 20 kb" → Resize image to 20 KB, Signature resize, SSC, GDS, SBI, IBPS · "word" → both converters · "visa" → UK, US · "xyz" → empty state |
| Keyboard and screen reader | "/" focuses; arrows move `aria-activedescendant`; Enter opens; Escape and outside click close; result count read out; axe: no problems with results open or empty (3 browsers) |
| Offline proof line | True in Chromium, Firefox, WebKit: page loaded, network cut, photo and signature made and downloaded, **0 requests** while offline (`offline.mjs`). The line stays. |
| Trends strip | Shown with fresh data; **left out** when the data is missing or older than 3 days (both builds checked). Without it, the privacy section turns white so two grey bands never touch. |
| SEO | Title 39 characters, description 128; one H1, an H2 per section; Organization + WebSite JSON-LD, no SearchAction; `seo-audit.py` 0 problems on both builds |
| Launch | `launch-audit.py github` and `domain`: 0 problems |
| Existing suites | All pass: specs, photo, trends, search unit, photo-site-audit, header, a11y, home-search, offline (3 browsers each); ui-system, photo pages and tools, all presets, extras, phase 4, photo a11y, page tools, PDF to Word, Word to PDF, phones (Chromium) |

## Notes for Aman

- **Lighthouse ran with Cloudflare Web Analytics off**, because this container cannot reach cloudflareinsights.com. The live .com loads one small analytics script; expect the same scores, but check once after launch.
- **WebKit offline test:** Playwright's offline switch in WebKit also stops the test from handing a file to the page ("NotReadableError"), which real Safari in airplane mode doesn't do. In WebKit the test refuses every network request instead.
- **The Trends strip is decided at build time.** It stays fresh because the site rebuilds after each daily Trends run. If those runs stop for more than 3 days, the strip disappears at the next build; until then the last build keeps showing it.
- **Tests updated for the new homepage:** `ui-system.mjs` (hero checks, two new hero baselines), `phones.mjs` (search instead of the old picker), `a11y.mjs` (accepts the focus ring on the search box around a borderless field).
- **Not done:** the brief's "link to the full Questions page". The site has no separate Questions page yet.
- **Exam chip order** is our guess at "most searched" (no search data yet). DSSSB, RRB NTPC and UPSC are not on the page because those presets don't exist.

## Screenshots

`desktop-1440.png`, `phone-375.png`, `phone-375-first-screen.png`, `search-results-1440.png`, `search-empty-1440.png`, `search-sbi-375.png`, `what-next-sbi-1440.png`, `what-next-trend-1440.png`.

## Fixes after approval (2 January 2027)

- **Screenshots** retaken on the latest `trends` branch, with the logo.
- **Search placeholder:** under 480 px it is "Try: SBI photo"; wider screens keep the full hint.
- **Phone spacing:** sections on phones now have half the padding (32 px instead of 64 px). The gap from the hero chips to "Pick a tool" is 48 px, down from 104 px.
- **/questions/:** every FAQ already on the site, in three groups: About Shongken (homepage), PDF tools (one list per tool) and Photo, signature and exam tools. There is one H1, an H2 per group and an H3 per tool. It holds 130 answers. A question that repeats with the same answer on several photo pages appears once, under "Common questions". The header's "Questions" link and the homepage's new "See all questions" link both go there. The page is also in the footer, the sitemap and the search ("questions" and "faq" find it).
- **No Trends group:** the Trends pages have no FAQs to gather, so none is shown.
- **Checks:** Lighthouse 100 in every category on home, Questions and Word to PDF (phone settings, .com build), CLS 0. The launch and SEO audits found 0 problems on 181 pages. All suites pass. The header test now checks that "Questions" opens the page, and the phone hero baseline was updated for the new spacing.

New screenshots: `desktop-1440.png`, `phone-375.png`, `phone-375-first-screen.png`, `questions-1440.png`, `questions-375.png`.
