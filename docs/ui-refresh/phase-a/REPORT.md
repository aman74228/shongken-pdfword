# UI refresh, Phase A: design system

Branch `ui-refresh`, made from `main`. Nothing is on `main` yet, and the live site is unchanged.

The system is shown on `/design-system/`. That page is hidden from search engines and left out of the sitemap. Screenshots are in this folder:

- `desktop-1440-full.png`, `desktop-1440-pdf-menu.png`, `desktop-1440-photo-menu.png`
- `phone-390-full.png`, `phone-390-menu.png`

## What is in it

| Part | Where |
|---|---|
| Tokens (colour, type, space, radius, the one shadow, motion) | `src/brand/ui/tokens.css` |
| Inter (self-hosted, SIL OFL), reset, type, layout, section rhythm | `src/brand/ui/base.css`, `src/brand/fonts/Inter-*.woff2` |
| Components: buttons, fields, chips, segmented control, tool card, drop zone, file row, progress, result rows, notices, spec summary, table, tool grid, privacy strip, steps, FAQ, breadcrumb, reading column | `src/brand/ui/components.css` |
| Icons (Lucide, ISC) | `src/brand/ui/Icon.astro`. One icon per tool: `TOOL_ICONS` in `src/pdf/nav.ts` |
| Header with "PDF tools" and "Photo tools" menus, plus "Menu" on phones | `src/brand/ui/Header.astro` |
| Footer with four columns, the independence line and the licences link | `src/brand/ui/Footer.astro` |
| Signature fold, redrawn as line art | `src/brand/ui/FoldMark.astro` |
| Tool grid, privacy strip, FAQ | `ToolGrid.astro`, `PrivacyStrip.astro`, `Faq.astro` |
| New page shell (light theme, Inter preload) | `src/layouts/Shell.astro` |

The new system sits beside the old one, so the live pages don't change halfway through. Phase B moves every page to `Shell.astro`. After that, the old `src/brand/styles/`, `Base.astro` and Schibsted Grotesk can be removed.

## Decisions to know about

- **One colour added.** `border-strong` (#D3D3CF) is only 1.5:1 against white. A text field's outline needs 3:1 (WCAG 1.4.11), so fields and checkboxes use a new `border-input` (#8C8C88, 3.4:1). The drop zone keeps `border-strong`, because its button is the real control.
- **All other colours are as briefed.** Every text pair passes AA. The tightest are success at 4.8:1 and muted text on `surface-2` at 4.7:1.
- **Inter's optical sizes are on.** Big headings use Inter's tighter display cut automatically. The file is 73 KB, and only the Latin part loads up front. The ₹ sign and other extended characters (133 KB) load only on pages that use them.
- **Icons add no script.** Each icon is drawn into the HTML when the site is built, with a true 1.5 px line at any size.
- **Header.** It keeps the old header's behaviour and test hooks: real links in the HTML, close on Escape, outside click or tabbing away, and on phones the page behind the menu is out of reach. New in each menu: an icon and a one-line description per tool. The Photo menu also lists popular exams and visas as chips.
- **Footer columns:** PDF tools, Photo tools, Exams and visas (the eight popular ones plus "All exams"), Company. The licences link sits in the bottom line.
- **Motion.** Only the fold moves on its own. Hovers and state changes take 150–200 ms. The menu fades in over 200 ms.
- **Spec summary sample.** The values on the design-system page are marked as a sample, not any exam's rules.

## Checks

| Check | Result |
|---|---|
| New `tests/e2e/ui-system.mjs`: menus by mouse, keyboard and Escape; phone Menu; purple focus ring ≥2 px; no two grey bands in a row; reduced motion; axe with menus, FAQ and details open; no sideways scroll at 360, 390, 768, 1024 and 1440 px | All pass in Chromium, Firefox and WebKit |
| Visual checks: header menus (desktop and phone), tool card states, result states, compared with `tests/visual/baseline/` | Pass (Chromium) |
| Existing suites: word-to-pdf, pdf-to-word, page-tools, handoff, header, a11y, phones, photo-tool, photo-pages, photo-all-presets, photo-extras, photo-phase4, photo-a11y, `npm run test:photo`, SEO audit, photo site audit | All pass (Chromium) |
| JavaScript on `/design-system/` | Only the header's small inline script; no separate script file loaded |

Two test fixes:

- `header.mjs` failed one axe contrast check because axe measured the menu while it was still fading in. It and `ui-system.mjs` now wait for running animations to finish before measuring.
- The photo site audit now skips `/design-system/`, the same way it skips the engine lab page.

### Lighthouse (mobile, indexing on)

| Page | Perf | A11y | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Design system | 100 | 100 | 100 | 63* | 0.8 s | 0 |
| Home | 99 | 100 | 100 | 100 | 1.8 s | 0 |
| Word to PDF | 99 | 100 | 100 | 100 | 2.0 s | 0 |
| PDF to Word | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| Exam photo resizer | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| NEET (exam page) | 100 | 100 | 100 | 100 | 1.1 s | 0 |

\* The design-system page is deliberately marked noindex, which Lighthouse counts against SEO. The other pages still use the old design in Phase A; this is their starting point.

## Not done yet

- No live page uses the new look yet. That starts in Phase B with the homepage and the header on every page.
- There is no preview link for `ui-refresh`: GitHub Pages only deploys `main`. Review is by screenshots, or locally with `npm run build && npx astro preview`, then open `/shongken-pdfword/design-system/`.
- The share pictures (`public/og/`) still use the old dark style. They will be redrawn in Phase D.
