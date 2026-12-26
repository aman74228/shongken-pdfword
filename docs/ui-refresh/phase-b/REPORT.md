# UI refresh, Phase B: homepage and header

Branch `ui-refresh`. Nothing is on `main`.

## What changed

- **Homepage** rebuilt on the new design (`src/pages/index.astro`, layout `Shell.astro`), in the brief's order:
  1. The hero: the H1 "Free PDF and photo tools that never upload your files.", one line under it, and the fold. The Word to PDF / PDF to Word card is on the right. On phones the card comes straight after the H1 and that line.
  2. The tool grid, in two groups: PDF tools, and Photo and signature tools.
  3. Popular exams and visas, as chips.
  4. The privacy strip, in a grey band.
  5. The three steps.
  6. The FAQ, in a grey band, then the new footer.
- **The fold follows the switch.** On PDF to Word, the PDF page turns into a Word page.
- **Title, description and structured data are unchanged.** I added two FAQ answers: where the exam sizes come from, and how much layout PDF to Word keeps. They replace the "What comes through" section, which isn't in the brief's order.
- **The file picker** (`src/pdf/components/FilePicker.astro`) uses the new tool card, drop zone, file row and buttons. Its behaviour is unchanged: the switch, drag and drop, Remove, and Convert, which hands the file to the tool page.
- **The new header is on every page**, including the pages that still have the old dark look.
  - It now carries its own styles, so the old design can't change it.
  - Its classes have their own names (`nav-item`, `hchip`, `hbtn`), so tool-page code can't pick it up by mistake. This mattered: a test found the menu items through the class `.item`, which tool pages also use.
  - Old pages also load `palette.css` (colours only, no names that clash with the old tokens) and `core.css` (Inter and the icon rules).
- **The header sticks to the top**, so anything scrolled into view, such as the "Questions" link target, now stops below it (`scroll-padding-top`).
- **Removed from the homepage:** the dark panels, the route animation, the scroll reveals and the `motion` script. Only the fold moves on its own now.

## Checks

| Check | Result |
|---|---|
| `ui-system.mjs`, now also covering the homepage at 1440 and 390 px | All pass in Chromium, Firefox and WebKit |
| What the new homepage checks cover | "Choose Word file" in view without scrolling; no two grey bands in a row; no dark sections; the switch changes both the card and the fold; Selected state and Remove; axe; JavaScript under 100 KB; no sideways scroll at 360–1440 px; the new header on five old-design pages |
| New screenshot baselines | `home-hero-1440.png`, `home-hero-390.png`. The three header-menu baselines were updated after I checked the new look by eye |
| `header.mjs` | All pass in Chromium, Firefox and WebKit |
| Existing suites (Chromium): word-to-pdf, pdf-to-word, page-tools, handoff, a11y, phones, photo-tool (desktop and phone), photo-pages, photo-all-presets, photo-extras, photo-phase4, photo-a11y | All pass |
| `npm run test:photo`, SEO audit, photo site audit | 127 pass; 41 pages with 0 problems; all pass |

Test fixes, none of which change what is being checked:

- `header.mjs` now finds the wordmark as `.wordmark`, and a menu link's name as `.nav-item-name`.
- The wait for animations before axe runs now gives up after 1 s. Firefox never finishes a transition inside a closed FAQ item, so without the limit the test waited forever.

### Lighthouse (mobile, indexing on)

| Page | Perf | A11y | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Home | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| Word to PDF | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| PDF to Word | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| Exam photo resizer | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| NEET | 100 | 100 | 100 | 100 | 1.1 s | 0 |

The homepage went from 99 to 100, mainly because the `motion` animation script is gone.

## Screenshots

All in this folder:

- The homepage's first screen, the full page, and the PDF to Word state, at 1440 and 390 px.
- The new header on Word to PDF (desktop) and on NEET (phone).

## Not done yet

- **Tool, exam and photo pages** still have the old dark look under the new header. They move over in Phase C. Until then, a white header over a dark page is expected.
- **Footer.** The homepage has the new footer; every other page still has the old one, until Phase D.
- **Left for clean-up in Phase C/D:** the old header component (`src/brand/components/Header.astro`) is no longer used. The old fold (`FoldPill`), `RouteDiagram` and `Base.astro` are still used by the tool pages, and go once Phase C moves those pages over.
