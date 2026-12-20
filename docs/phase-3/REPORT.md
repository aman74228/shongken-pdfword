# Phase 3: PDF to Word

Live page: `/pdf-to-word/`. The homepage picker's "PDF to Word" mode now hands the file to it.

## How it works (plain words)

1. **pdf.js** (Apache-2.0) opens the PDF on your device. We take out every piece of text with its
   position, font, size, weight and colour, every picture, every ruled line, and every link.
2. A **layout step** puts the pieces back together: lines → paragraphs (a line ends a paragraph when the
   next word would have fitted on it), headings (from text size), bullet and numbered lists, ruled
   tables (from the lines drawn on the page, including merged cells and cell shading), pictures in
   reading order, page breaks, and repeated top/bottom lines become the header and footer with live
   page numbers ("Page 3 of 10" becomes "Page {PAGE} of {NUMPAGES}").
3. The **docx** library (MIT) writes a real Word file in a Web Worker, so the page never freezes.
   Nothing is uploaded: the network log shows only same-origin GETs for the page and the code.

Code: `src/pdf/pdf2word/` (extract, layout, build, worker, converter, messages) and
`src/pdf/components/PdfToWordTool.astro`.

## Checks (all pass in Chromium, Firefox and WebKit)

`node tests/e2e/pdf-to-word.mjs <url> <browser>` converts every fixture in a real browser, downloads
the Word files and opens them with python-docx:

| File | What is checked in the Word file |
|---|---|
| resume.pdf | Heading 1 "Riya Sharma", 5 list items (one nested), the link, the dates right-aligned on a tab stop |
| invoice-inr.pdf | one 8 × 4 table, ₹90,506.00 in the last row, shaded header row |
| long-report.pdf | 10 pages (9 page breaks), header text, footer with PAGE and NUMPAGES fields, 20+ headings |
| hindi-gujarati.pdf | "हिंदी में परीक्षण", "ગુજરાતીમાં પરીક્ષણ", ₹1,25,000; a note is shown |
| images-landscape.pdf | 2+ pictures, a landscape section, the 8-column table |
| locked.pdf | asks for the password; wrong one explained; right one converts |
| scanned.pdf | refused: "This PDF is a scan, so it has no text to convert." |
| corrupt.pdf, not-a-pdf.pdf | refused before converting, with what to do next |

Side-by-side pictures (original PDF left, our Word file opened in desktop LibreOffice right):
`docs/phase-3/compare-*.png`. They match closely: same fonts, sizes, colours, spacing, tables, pictures.

Homepage handoff (`tests/e2e/handoff.mjs`): a PDF chosen on the homepage converts on the tool page.

## Speed and size limit (desktop, measured)

| File | Chromium | Firefox | WebKit |
|---|---|---|---|
| 9 test files together | 0.9 s | 1.4 s | 1.4 s |
| 600 text pages | 2.3 s | | |
| 3,000 text pages | 11 s | 22 s | 19 s |
| 121 MB (600 pages + 40 big photos) | 16 s | 28 s | 21 s |
| 241 MB | 23 s | | |

Limit set to **100 MB** per file: desktop browsers handled 240 MB, and phones have far less memory,
so 100 MB leaves room. Aman to try a big PDF on a phone.

JavaScript before a file is chosen: 17 KB. pdf.js and the Word writer load only after a file is chosen.

## Hindi and Gujarati

PDFs from LibreOffice and Word store the real text of joined scripts in "ActualText" tags, because the
drawn glyphs alone do not spell the words. pdf.js ignores those tags, so we ship a small patch to its
worker (`scripts/patch-pdfjs.mjs`) that passes them on. Result: words come through correctly, but a few
words still get a stray space inside them (pdf.js guesses spaces from glyph gaps, which are unreliable
for these scripts). About 4 in 5 words come out exactly right on the test file. The user is told
before downloading.

## Known limits

- Scanned PDFs: no OCR yet, clearly refused.
- Two-column pages become one column in reading order (a note is shown).
- Charts and drawings made of lines and shapes are left out (a note is shown when a page has many).
- Tables are found from ruled lines. Tables without lines become tab-separated text.
- Vertical merges in tables are not rebuilt (horizontal merges are).
- Fonts are kept by name; Word substitutes if the font is not installed.
- Phones not yet tested by Aman.
