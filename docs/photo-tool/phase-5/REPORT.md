# Photo tool, Phase 4 and Phase 5

Branch `photo-tool`. Built while Aman was away (21–22 Dec 2026).

## Phase 4 (Wave 2 and Wave 3 presets): blocked, nothing shipped

Rule 12 says a preset ships only with an official source. This container's network refuses every government and test-owner site needed, so no Wave 2 or Wave 3 preset was added. No numbers were taken from memory or blogs.

Refused hosts: `ojas.gujarat.gov.in`, `gpsc.gujarat.gov.in`, `www.tnpsc.gov.in`, `dsssb.delhi.gov.in`, `upsssc.gov.in`, `voters.eci.gov.in`, `eci.gov.in`, `www.nios.ac.in`, `sdmis.nios.ac.in`, `travel.state.gov`, `www.gov.uk`, `www.canada.ca`, `ociservices.gov.in`.

Two ways to unblock (pick one):

1. **Allow the hosts.** At the end of this session Claude asked to add them to the environment's allowed hosts (you will see an approval card). Then a new session can fetch the notices itself.
2. **Download them yourself** into `docs/photo-tool/sources/` (gitignored):

| Preset | Official place to look |
|---|---|
| Gujarat OJAS / GPSC | ojas.gujarat.gov.in (photo and signature upload instructions), gpsc.gujarat.gov.in (latest advertisement) |
| TNPSC Group 4 | tnpsc.gov.in, Group 4 notification PDF |
| DSSSB | dsssb.delhi.gov.in, latest advertisement |
| UPSSSC | upsssc.gov.in, PET notice |
| Voter ID (Form 6) | voters.eci.gov.in, photo guidance on the form page |
| NIOS | nios.ac.in, admission prospectus |
| US visa | travel.state.gov, "Photo requirements" |
| UK visa and passport | gov.uk/photos-for-passports and the visa photo guidance |
| Canada visa | canada.ca, "Visa application photo specifications" |
| Schengen | the chosen country's embassy page in India (rules differ by country) |
| OCI | ociservices.gov.in, photo and signature specifications |
| IELTS, TOEFL, GRE, GMAT, SAT | the test owner's own site (ielts.org, ets.org, mba.com, collegeboard.org) |

## Phase 5: full checks

All runs on 22 Dec 2026.

| Check | Result |
|---|---|
| Unit tests (`npm run test:photo`) | 99 pass, 0 fail |
| Spec sources (`npm run test:specs`) | pass: every entry has an official link, page, quote and check date |
| Type check (`astro check`) | 0 errors |
| `photo-pages.mjs` (fold at 390 × 844 and 1440 × 900, titles, schema, sources, real 20/50/100 KB outputs) | all pass: Chromium, Firefox, WebKit |
| `photo-tool.mjs` | all pass: Chromium, Firefox, WebKit, phone |
| `photo-extras.mjs` | all pass: Chromium, WebKit. Firefox passes with the white-background result skipped (no WebGL in headless Firefox here) |
| `photo-a11y.mjs` (axe + keyboard, 10 pages, 390 and 1440 px) | all pass: Chromium, Firefox, WebKit |
| SEO audit (`tests/seo-audit.py`) | 34 pages, 0 problems |
| JavaScript before a photo is chosen | 37.5 KB raw, 14 KB gzipped (budget 100 KB) |
| Network | no request leaves the site in any test |
| Cloudflare build under the real `_headers` (strict CSP, via wrangler) | `photo-pages` and `photo-extras` pass; white background works without `unsafe-eval` |
| PDF site after the shared header and footer change | `a11y.mjs`, `phones.mjs`, `page-tools.mjs`: all pass |

### Lighthouse, mobile, Cloudflare build with indexing on

All 18 photo pages: **100 / 100 / 100 / 100** (performance, accessibility, best practices, SEO). LCP 0.9–1.7 s, CLS 0–0.001. The home page also scores 100 in all four.

One fix came from this: the Download button had no `href`, so SEO scored 92. It now has one.

### Added in Phase 5

- A share picture (Open Graph) for each of the 18 photo pages: `node scripts/make-photo-og.mjs` → `public/og/photo-*.png`. Numbers on them come from the data file.

## What does not work yet

- Phase 4 presets (above).
- White background not checked in a real Firefox or on a low-end Android phone.
- No real-phone test yet; only emulated iPhone 15 and Pixel 7.
- UPSC and RRB have no page: their sizes are behind a login or on sites that block us.
- Print sheet not test-printed at a photo lab.

Merge plan for after the domain move: `CHECKLIST.md` in this folder.

## Full checks (22 Dec 2026)

No new presets in this round. All checks below pass.

| Check | What it proves | Result |
|---|---|---|
| `tests/e2e/photo-all-presets.mjs` (new) | Every one of the 32 presets, from its own page, makes a file that opens as a picture and passes Check my file against the notice | 32 of 32, in Chromium, Firefox and WebKit |
| Network log (same test) | No request goes to another site. No POST, PUT, beacon or request body. After a picture is chosen, only the site's own script and engine files load | 288 requests, all clean, in all three browsers |
| `tests/e2e/photo-a11y.mjs` (now all 24 photo pages, was 10) | axe WCAG 2.2 AA at 390 and 1440 px, keyboard use, focus, screen-reader announcements | pass, in all three browsers |
| `tests/photo-site-audit.py` (new) | The sitemap lists every public page and only built pages. `robots.txt` is right for INDEXABLE on and off. Every photo page has WebApplication (free), HowTo, BreadcrumbList and FAQPage data, its breadcrumbs resolve, its FAQ data matches the questions shown, and it has no rating markup. Every photo page has the independence line and source links, and is reachable from the home page | pass on the GitHub build and the Cloudflare build |
| `tests/seo-audit.py` | Unique titles, descriptions, H1s and canonicals. Internal links and assets resolve. Link text says where it goes | 40 pages, 0 problems |
| `photo-pages`, `photo-tool` (and phone), `photo-extras`, `photo-phase4` | Page content and the full tool flow | pass, in all three browsers |
| PDF site: `a11y`, `phones`, `page-tools` | Shared header and footer did not break the PDF site | pass |
| Unit and spec tests, `astro check` | Engine rules; every preset has an official source, quote and check date | 127 + 97 pass, 0 errors |
| Lighthouse, mobile, Cloudflare build | Six newest pages | 100 / 100 / 100 / 100 (run on 22 Dec) |

Found and fixed:
- `/sat-photo-requirements/` was an orphan: no other page linked to it. It is now linked from the US visa page.
- `photo-tool.mjs` on WebKit read the screen-reader message a moment too early. It now waits.

Merge plan: `CHECKLIST.md`. Important: `deploy.yml` deploys every push to `main` to GitHub Pages. It must be switched off or changed before merging, or the merge will rebuild the old github.io copy over its redirect pages.
