# UI refresh, Phase C: tool and exam pages

Branch `ui-refresh`. Every PDF tool page, photo tool page and exam page now uses the new design. Each tool works the same as before.

## What changed

- **Page layout** (`ToolPage.astro`, `PhotoPage.astro`, both now on `Shell`). At the top: breadcrumb, the tool's icon, the H1 and a one-line intro, then the tool card. On desktop the card sits beside the text. Below the card come the how-to steps, the rules table (exam pages), what converts well and known limits (PDF pages), rejection reasons, the FAQ, related tools and the new footer. Grey and white sections alternate, and two grey bands never sit next to each other (exam pages work out the order from which sections they have).
- **Phones:** on photo pages the intro moves under the card, so the Choose button shows without scrolling at 390 × 844. PDF pages already fit.
- **Tool card** (`tool-card.css`, rewritten): white card with a thin border. The drop zone has a grey dashed outline that turns purple on drag-over. The segmented switch for modes is new. There is one purple primary button per state, and Download is now the primary button. Warnings use the warning colours, and the progress bar is 4 px. The fold pill is now the new line-art fold mark.
- **Photo tool:** "Make my file / Check my file" is now a segmented control. The upload chips turn purple-tint when chosen, and the fields use the 3:1 input border. The spec summary is one line in tabular numbers with dots between items; screen readers hear commas. "Our choice" and conflict notes use the warning style at normal weight. Pass, check and fail rows are coloured status rows.
- **Plain titles:** the Word to PDF and PDF to Word titles no longer have the fold pill inside them. They now read "Word to PDF, right in your browser" and "PDF to Word, ready to edit".
- **Two class-name clashes fixed:** the design system's `.result` / `.results` became `.result-row` / `.result-list`, because the tools already use `.result`. Inside tools, the homepage's framed `.file-row` is turned off.
- **Test fix:** `tests/e2e/phones.mjs` now waits for Word to PDF's one-time isolation reload before it picks a file, as the other Word to PDF tests already do. On iPhone (WebKit) the faster new page finished loading before that reload, so the test lost the file.

## Checks

| Check | Result |
|---|---|
| ui-system, header | pass in Chromium, Firefox, WebKit |
| word-to-pdf, pdf-to-word, page-tools, handoff, a11y | pass (Chromium) |
| phones (iPhone 15, Pixel 7) | 37 pass |
| photo-tool (+ phone), photo-pages, photo-all-presets (32), photo-extras, photo-phase4, photo-a11y | pass (Chromium) |
| `npm run test:photo` | 127 pass, 0 fail |
| SEO audit / photo site audit | 41 pages, 0 problems / all passed |
| JavaScript before a file is chosen | 12–55 KB per tool page (limit 100 KB) |

**Lighthouse, mobile, Cloudflare build** (`build:cloudflare` + `wrangler pages dev`, the real target): home, Word to PDF, PDF to Word, exam photo resizer and NEET all score 100 / 100 / 100 / 100, LCP 1.1 s, CLS 0.

On the GitHub Pages-style preview, Word to PDF scores 96 (LCP 2.7 s) in about two of three runs. The page reloads itself once there so that coi-serviceworker can turn on isolation. Cloudflare sends the headers itself, so there is no reload and the score is 100.

## Screenshots

`*_d.png` is 1440 × 900 and `*_m.png` is 390 × 844, both first screen. `full/` has full pages. There are also two photo tool states (a check result, and Details and sources open on a phone).

## Not done yet (Phase D)

The legal and info pages (About, Privacy, Terms, Contact, Licences), the 404 page and the engine lab still use the old layout and footer.
