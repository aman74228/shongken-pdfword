# Phase 2: Word to PDF

Live: https://aman74228.github.io/shongken-pdfword/word-to-pdf/

## What works
- Choose, drop or add several .docx/.doc files. They convert one after another; each PDF downloads as soon as it is ready, and can be downloaded again from the list.
- Before converting, each file is checked on the device: empty, not a Word file, damaged, too large and password-locked files get a clear message and a next step.
- Warnings before download (rule 6): fonts the converter does not have (for example Aptos, Georgia), scripts with no font yet (Bengali, Tamil, Telugu, Kannada, Malayalam, Punjabi, Odia, Chinese/Japanese/Korean, Thai), embedded charts or spreadsheets, and older .doc files.
- Password-locked Word files: the user types the password; the file is unlocked on the device with the browser's own crypto (LibreOffice cannot open them itself), then converted. Wrong passwords are explained.
- Working state: the fold pill is the progress ("Getting the converter ready 44%", "Starting the converter", "Converting 2 of 4"), with Cancel.
- Done: thumbnail of page 1, page count, file size, "Download PDF", "Convert another".
- Phones and data saver: asks before the 74 MB first download. Computers start straight away.
- A Word file chosen on the homepage carries over to this page (held in browser storage for the page change, deleted as soon as it is read).
- Unsupported browsers (no isolation, no WebAssembly) get a clear message.

## File size limit (measured, Chromium)
| File | Result |
|---|---|
| 600-page text report | 10.5 s |
| 25 MB of uncompressible photos | 6.2 s |
| 30 MB | 9.2 s (also passes in Firefox 10.2 s and WebKit 10.7 s) |
| 35 MB | 7.1 s |
| 40 MB | runs out of memory (stalls) |
| 50 MB | runs out of memory |

Limit set to **30 MB** for a safety margin. A big file that stalls is reported as "ran out of memory", not "damaged".

## Tests
`node tests/e2e/word-to-pdf.mjs <url> chromium|firefox|webkit`: 21 checks, all pass in all three browsers. The PDFs are opened with pdftotext/pdfinfo: ₹, Hindi and Gujarati text, "Page 3 of 10", page counts, and the locked file's text. Network log: only same-origin GETs with no body, so nothing is uploaded.
`tests/e2e/handoff.mjs`: the homepage hand-off converts and leaves nothing in storage.

## JavaScript before a file is chosen
Tool page 31 KB (12 KB compressed). pdf.js (98 KB compressed) loads only after the first PDF is ready, for the thumbnail.

## Not yet verified
Real phones: Aman to test on iPhone/Android. Phase 0 showed iPhone 15 works with the engine.
