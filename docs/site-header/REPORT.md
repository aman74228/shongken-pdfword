# Shared header and homepage photo section (23 Dec 2026)

## What changed
- **One header on every page:** `src/brand/components/Header.astro`, used by home, PDF tools, photo pages, reading pages and 404. The link lists live in `src/pdf/nav.ts`: `TOOLS`, `HEADER_PHOTO_TOOLS` and `HEADER_POPULAR`.
  - **Desktop:** Shongken (home) · PDF tools (all 8) · Photo tools (5 tools and 8 popular) · Questions.
  - **Phones (under 760 px):** one "Menu" button opens a full-screen list of the same links, with "Close".
  - **How the menus work:** they are disclosure buttons (`aria-expanded`) over ordinary links. All 23 links are in the HTML at load, so search engines follow them. Escape closes a menu and returns focus to its button. So do a click outside, or tabbing out. Opening one menu closes the other. The current page is marked with `aria-current`.
  - **While the phone list is open:** the page behind is out of reach (`inert`), scrolling is locked, and focus starts on Close.
  - **Questions** goes to the page's own questions where it has some, and to the homepage questions where it doesn't.
  - Privacy is no longer in the header. It stays in the footer.
- **Homepage:**
  - The title is now "Shongken: free Word to PDF, PDF and photo tools", with a new description.
  - New section "Photos and signatures for forms", right after the hero: 4 tool cards and chips for 8 popular exams, plus "All exams".

## Checks
| Check | Result |
|---|---|
| New `tests/e2e/header.mjs`: links on 8 kinds of page, mouse, keyboard (Tab, Enter, Space, Escape), outside click, phone list, focus, inert, axe with menus open | pass: Chromium, Firefox, WebKit |
| Every photo test (`photo-all-presets`, `photo-pages`, `photo-tool`, `photo-extras`, `photo-phase4`, `photo-a11y`) and PDF test (`a11y`, `page-tools`, `phones`) | pass: Chromium, Firefox, WebKit, and on phone |
| SEO audit, photo site audit, `astro check`, unit tests | pass: 40 pages, 0 problems |

Lighthouse, mobile, Cloudflare build with indexing on:

| Page | Perf | A11y | BP | SEO | LCP | JS |
|---|---|---|---|---|---|---|
| Home | 100 | 100 | 100 | 100 | 1.8 s | 39 KB |
| Word to PDF, PDF to Word, Merge PDF | 100 | 100 | 100 | 100 | 0.9 s | 9–17 KB |
| Exam hub, NEET, passport, US visa | 100 | 100 | 100 | 100 | 1.1 s | 19 KB |
| Privacy | 100 | 100 | 100 | 100 | 0.9 s | 0 KB |

The first home run scored 92: it was the first request after the local server started. Three repeat runs all scored 100.

Screens: `screens/`.
