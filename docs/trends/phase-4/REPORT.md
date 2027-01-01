# Phase 4: launch pages and final checks (31 Dec 2026)

## What was asked, and what was done

| # | Ask | Done |
|---|---|---|
| 1 | Title under 60, description under 155, canonical from `SITE_URL`, share image, on every page | Yes. 201 pages checked; 14 titles and descriptions shortened. Topic page titles are clipped automatically. |
| 2 | sitemap.xml, robots.txt (block all while not indexable), favicon set, 404 in our design | Yes. New favicon set: `.ico` (16/32/48), SVG, Apple 180, 192 and 512 PNGs and a web manifest, all the plain letter S in Inter on near-black. |
| 3 | About, Contact, Privacy, Terms in plain English | Yes, now cover the whole site: store nothing, files never leave the browser, not linked to any exam body, photos/names/dates never saved, Trends data source, hosting (switches between GitHub and Cloudflare). Contact shows hello@ on the .com, Gmail until then. |
| 4 | `_headers` for Cloudflare, COOP/COEP on /word-to-pdf/ only | Yes (already built in Phase 6). Tested in Cloudflare's own local server: the headers appear on /word-to-pdf/ and not on the homepage. |
| 5 | One setting to move to the .com | `SITE_TARGET=domain` plus `DOMAIN=https://…` (the Cloudflare build sets the first). It changes the address, base path, indexing and contact email. github.io is always noindex. The build refuses to run without a valid `DOMAIN`. |
| 6 | Lighthouse | Below. |

## Lighthouse (mobile, .com build, Cloudflare local server, indexing on)

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Home | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| Word to PDF | 100 | 100 | 100 | 100 | 1.0 s | 0 |
| NEET photo | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| /trends/ | 100 | 100 | 100 | 100 | 1.1 s | 0 |

On Astro's plain preview server (no `_headers`), Word to PDF scored 95 with LCP 2.9 s, because the page reloads once to turn on cross-origin isolation. Cloudflare sends the headers itself, so no reload is needed.

## Also fixed

- **Trends on Cloudflare.** Cloudflare's build can't see the `trends-data` branch the way GitHub's deploy does. `scripts/fetch-trends-data.mjs` now copies the data in first; if that fails, the site still builds and /trends/ says the data isn't ready. The daily Trends job asks Cloudflare to rebuild through a deploy hook (secret `CF_DEPLOY_HOOK`).
- **Safety re-check at build time.** The real data on `trends-data` was made before the Phase 2 safety rules, and showed some topics they now leave out (adult and gambling pages in Bengali and Hindi, a few others). Every build now re-checks every topic against today's block and hide lists, so an edit to those files works on the next build. Added: two adult words and three gambling words in native scripts; Ajmal Kasab and Dawood Ibrahim (crime) to the hide list.
- **Favicon colour** changed from the old design's black to the new near-black.

## Checks run

- `npm run test:trends` 55 pass, `npm run test:photo` 127 pass, `test:specs` pass.
- `tests/launch-audit.py` (new): github build 201 pages, 0 problems; .com build 201 pages, 0 problems.
- `seo-audit.py` (new 60/155 limits) 0 problems, `photo-site-audit.py` all passed.
- trends-pages in Chromium, Firefox and WebKit; ui-system, header, a11y (axe + keyboard), phones: all passed.

## What does not work yet

- hello@ only works after email routing is set up on the domain (checklist step 4).
- Trends refreshes daily on Cloudflare only after `CF_DEPLOY_HOOK` is added.
- The real `trends-data` is from before the Phase 2 rules; the first daily run from `main` replaces it.

What Aman must do before launch: `docs/launch/CHECKLIST.md`.

## Fixes after approval (1 Jan 2027)

1. **Data workflow on main.** Only `.github/workflows/trends.yml` changed on `main` (pushed with `[skip ci]`, so no deploy ran). It runs the collector from the `trends` branch until that branch is merged, then switches to main's own code by itself. It still commits only to `trends-data`.
2. **Privacy page.** Names the YouTube Terms of Service and Google Privacy Policy whenever YouTube lists are shown (none yet: no `YOUTUBE_API_KEY`). On the .com it describes Cloudflare Web Analytics (no cookies, nothing stored in the browser), and the security policy allows only its two Cloudflare addresses.
3. **github.io redirect build**, ready but not deployed: 200 old pages plus a catch-all 404 send visitors to the same path on the .com, keeping `?query` and `#hash`, with canonical and noindex. It also clears the old Word to PDF engine cache. Tested in Chromium, Firefox and WebKit.
4. **Game and calls.** Confirmed in both builds: `/trends/game/` is not built (`TRENDS_GAME` is off) and `/trends/calls/` is not built or linked (no calls yet). The launch audit now fails if either appears while off.
