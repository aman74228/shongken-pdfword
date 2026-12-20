# Phase 4: page tools

Six new tools, all running in the browser. No file is uploaded.

| Page | What it does |
|---|---|
| `/merge-pdf/` | Join two or more PDFs, in the order you set (arrows or drag). |
| `/split-pdf/` | Pick pages or ranges ("2-4, 7") into one PDF, each range as its own PDF, or every page as its own PDF (zip). |
| `/organize-pdf/` | Move, remove and turn pages, then save. |
| `/rotate-pdf/` | Turn single pages or all pages. |
| `/jpg-to-pdf/` | Photos to one PDF, a page each. Page size: same as picture, A4 or Letter; optional white border. |
| `/pdf-to-jpg/` | Each page as a JPG at 150 or 300 dpi. One page gives a .jpg, several give a zip. |

The homepage tools section now shows the two converters large and the six page tools below them.

## How it works (plain words)

- **pdf-lib** (MIT) rewrites PDFs: copies pages between files, sets rotation, places pictures. It runs in a Web Worker so the page never freezes.
- **pdf.js** (Apache-2.0, already used for PDF to Word) draws the page previews and the JPGs.
- Pages are copied, not converted, so merge, split, rotate and reorder never lower quality.
- JPG and PNG go into the PDF exactly as they are. WebP and GIF are changed to PNG first; HEIC works where the browser can open it (Safari).
- Zip files are made by our own small zip writer (`src/lib/zip-write.ts`), so no extra library is needed.
- Two shared components: `FileListTool` (merge, JPG to PDF) and `PageGridTool` (split, rotate, reorder, PDF to JPG).
- Everything works with a keyboard and screen reader: every page and file has buttons; dragging is only a shortcut. Changes are read out ("Page 3 is now number 1 of 10").

## Checks

`tests/e2e/page-tools.mjs`, run in Chromium, Firefox and WebKit: **ALL PASSED** in all three (32 checks each). Every download is opened and checked with poppler and ImageMagick:

- Merge: 3 files → 14 pages in the chosen order, page sizes kept. Damaged, locked and fake PDFs are explained and block the button.
- Split: ranges, tapping pages, separate ranges (zip of 2), every page (zip of 10, each opens). Out-of-range numbers are marked.
- Rotate: single pages (0, 90, 270) and all pages.
- Reorder: move with buttons, drag with the mouse, remove, turn.
- JPG to PDF: 4 pictures → 4 pages; "same as picture" gives 1200×900 px → 900×675 pt; the JPG is embedded without re-compressing; A4 pages turn to suit each picture; a text file named .jpg is refused.
- PDF to JPG: zip of 3; a single page at 300 dpi gives 2481×3508 px.
- No data sent anywhere, and no requests to other sites.

### Size (desktop, `tests/e2e/page-tools-size.mjs`)

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Merge 121 MB + 120 MB (680 pages, 241 MB out) | 1.7 s | 2.0 s | 2.2 s |
| Split 121 MB, every page (640 PDFs) | 1.6 s | 3.2 s | 2.1 s |

Limit: **200 MB per PDF**, **50 MB per picture**. Phones have less memory, so very large jobs may stop with the "ran out of memory" message rather than fail silently.

### Layout

- The file picker is fully visible without scrolling on every tool at 1440×900 and 390×844.
- About 12 KB of JavaScript before a file is chosen. pdf.js and pdf-lib load only after.

## Screenshots

- `merge-desktop.png`, `merge-mobile.png`
- `split-desktop.png`, `split-mobile.png`
- `organize-desktop.png`, `organize-mobile.png`
- `home-tools-desktop.png`, `home-tools-mobile.png`
- `jpg-to-pdf-page-desktop.png`, `jpg-to-pdf-page-mobile.png`

## Does not work yet

- Password-protected PDFs are refused with a clear message (we never break a password; unlocking for page tools is not built yet).
- Bookmarks and form fields are not carried into new files.
- Pages cannot be dragged past the edge of the scrolling page list; use the arrow buttons for long moves.
- No OCR: text in photos is not searchable.
