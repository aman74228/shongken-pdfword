# Phase 6: full checks and Cloudflare move prep

The moving guide is in [CHECKLIST.md](CHECKLIST.md).

## What changed

- **Cloudflare build ready.** Run `SITE_URL=https://yourdomain.com npm run build:cloudflare`. It builds at the root of the domain with indexing on. Every build now also writes `dist/_headers`. Cloudflare reads that file; GitHub Pages ignores it.
- **Security headers** (Cloudflare only): a strict Content Security Policy, plus nosniff, referrer and permissions policies on every page. Word to PDF gets real COOP/COEP headers. It also gets a looser script rule (`unsafe-eval`), because LibreOffice's start-up code needs it. Engine and asset files are cached for a year.
- **Contact page** now shows aman74228@gmail.com as the main way to get in touch. GitHub issues are listed second.
- **Phones:** on screens under 1024 px, the homepage intro paragraph now sits below the file picker. Before this, on an iPhone 15 the "Choose Word file" button sat below the fold. The desktop layout is unchanged.
- **Accessibility:** the download buttons' screen-reader names now begin with their visible text ("Download PDF: …", "Download Word file: …").
- **New tests:**
  - `tests/e2e/a11y.mjs`: an axe scan of every page and tool state, plus a keyboard walk.
  - `tests/e2e/phones.mjs`: real conversions by tapping, on emulated phones.

## Results

The Cloudflare build ran on Cloudflare's own local server (`wrangler pages dev`). The GitHub Pages build ran on `astro preview`.

| Check | Result |
|---|---|
| Conversions (Word to PDF, PDF to Word, 6 page tools), Chromium / Firefox / WebKit | All pass. Output files opened and checked. |
| Homepage file carried to tool page | Pass |
| No file data sent anywhere (network log) | Pass. Every request is a same-origin GET. |
| Phones (iPhone 15 on WebKit, Pixel 7 on Chromium): picker visible, every tool converts by tap, no sideways scroll | All pass |
| axe (WCAG 2.0, 2.1, 2.2 AA), 15 pages + 8 tool states at 390 and 1440 px, all three browsers | 0 problems |
| Keyboard: skip link first, visible focus ring on every stop | Pass on every page |
| Widths 360 / 390 / 768 / 1024 / 1440 | No page scrolls sideways |
| JavaScript before a file is chosen | Home 90 KB, tool pages 8–23 KB, reading pages 0 (uncompressed; budget 100 KB) |
| SEO audit (titles, descriptions, canonicals, links) | 16 pages, 0 problems |
| Headers on Cloudflare | Each path gets exactly one CSP. Isolation is on for Word to PDF only. |

### Lighthouse (mobile, Cloudflare build, indexing on)

All 14 pages score **100 / 100 / 100 / 100** (performance, accessibility, best practices, SEO). LCP is 0.8–1.7 s; CLS is 0.

## What does not work yet

- **Phones were emulated, not real.** iPhone results come from WebKit, which is close to Safari but not the same. A quick real-phone check after the move is in the checklist.
- **The headers only apply on Cloudflare.** On GitHub Pages, Word to PDF still relies on coi-serviceworker, and there is no CSP.
- **Domain not chosen yet.** The checklist explains how to choose one and what it costs (about $10–12 a year, the only cost).
- **Before ads:** the strict CSP blocks ad scripts. The checklist lists what to change (CSP, privacy page, consent, no ads on Word to PDF, ads.txt).
