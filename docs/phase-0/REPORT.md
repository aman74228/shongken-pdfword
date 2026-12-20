# Phase 0 report: Word to PDF engines

Date: 20 December 2026. Tested in headless Chromium 158, Firefox and WebKit (Linux, 4 threads), served locally from the production build.

## Recommendation

**Use LibreOffice as the only Word to PDF engine. Drop Quick mode.**

LibreOffice in the browser produced the same pages as desktop LibreOffice on every test file. Quick mode lost something on 4 of 5 files (page numbers, a page break, Hindi, Gujarati, ₹, image margins). A pre-check cannot reliably tell when Quick mode is safe, and the brief says never to fail silently. So Quick mode would rarely be offered and adds risk for little gain.

The cost of LibreOffice is a one-time 74 MB download (cached afterwards) and about 1 GB of memory. Phones are the open question: they need your test (see the end of this report).

## Results

| File | LibreOffice (browser) | Quick mode |
|---|---|---|
| Resume (headings, bullets, link, tab stops) | Matches desktop. 1 page | Converted; spacing and font differ |
| Invoice with ₹ and table | Matches desktop. ₹ kept | **₹ lost** in every amount |
| Long report: header, footer, "Page X of Y" | Matches desktop. 10 pages, numbers correct | **Page numbers lost** ("Page  of") |
| Hindi and Gujarati | Matches desktop (with the Noto fonts we add) | **All Hindi and Gujarati text lost** |
| Images + landscape pages | Matches desktop. 3 pages | **Page break lost** (2 pages); image runs past the margin |
| Legacy `.doc` | Converted correctly | Not supported |
| Corrupt `.docx` | **Engine hangs** (stopped after 60 s timeout) | Clear error |
| Empty file | **Makes a blank PDF** instead of an error | Clear error |
| Text file named `.docx` | **Makes a PDF of the text** instead of an error | Clear error |

Side-by-side images (desktop LibreOffice | browser LibreOffice | Quick mode): `docs/phase-0/compare/`.

The last three rows are why the tool will check every file before conversion (`src/lib/engines/precheck.ts`): empty, not a Word file, broken zip. If LibreOffice still stalls, it is stopped and restarted after a timeout. The user gets a clear message either way.

## Size, time, memory

| | LibreOffice | Quick mode |
|---|---|---|
| Download | 73.8 MiB (gzip), in 5 parts of at most 20 MiB | 2.3 MB |
| Unpacked in memory | 247 MB (wasm 147 MB + data 100 MB) | 2.3 MB |
| First load (local server, so no real network) | 5.7–6.0 s: download 2.8 s, unpack 1.2 s, start 1.4–2.1 s | 0.05 s |
| Expected first download on real networks | ~30 s at 20 Mbit/s, ~2 min at 5 Mbit/s | instant |
| Later visits | from this device's cache; no download | — |
| Conversion per file | 0.07–1.2 s (first file slowest) | 0.01–0.14 s |
| Engine memory | **1,024 MB** reserved (fixed) | 10–13 MB |

Real-network times are estimates from file size; your phone test will give real numbers.

In all three browsers the PDF text was checked with `pdftotext`: Hindi, Gujarati and ₹ are present, and the footer reads "Page 3 of 10" on page 3.

## Browsers

| Browser | Status |
|---|---|
| Chromium (Chrome, Edge, most Android) | Works. Cross-origin isolation through the self-hosted service worker works. |
| Firefox 1543 (Playwright) | Works. Same results as Chromium; engine ready in 5.4 s locally. |
| WebKit 2359 (Playwright, desktop Linux build of Safari's engine) | Works. Same results; engine ready in 6.0 s locally. Real iPhones may still fail: iOS caps memory per tab, and the engine reserves 1 GB. |
| Windows desktop, Chrome 159 (live site) | Works. First real download: 74 MB in 15 s; ready in 18.8 s. Same results. |
| **iPhone 15, iOS 26.6, Safari (live site)** | **Works** after the isolation fix below. Engine ready in 4.7 s from cache (start 4.2 s), full 1 GB granted. Conversions 0.07–0.7 s. Every PDF is the same size, to the byte, as on desktop. |
| iPhone, Chrome | Same engine as Safari underneath, so the same fix applies. Not retested. |
| Android | Not tested yet. |

## iPhone fix

The first iPhone runs failed: the page was never cross-origin isolated, so LibreOffice could not start its helper threads. The cause was `coi-serviceworker`: it asks any browser without `window.chrome` or `window.netscape` (which includes Safari) for COEP "credentialless", and iOS Safari does not support that. The lab now forces COEP "require-corp", which every browser supports. That's safe because all our files are same-origin. After the fix the iPhone showed "Isolated: yes" and passed every test.

## Privacy check

Network log during the full run in all three browsers: in Chromium, 51 requests, **0 to any other site, 0 that sent data** (all GET requests for our own pages and engine files). Converted files exist only as in-memory blobs.

## What I built

- Astro + TypeScript project. Site URL, base path and the `INDEXABLE` switch are in `site.config.mjs`. Every page has `noindex` while `INDEXABLE` is off.
- GitHub Actions deploy to Pages on every push to `main`. It fails the build if any file is over 25 MiB.
- `scripts/prepare-engines.mjs`: copies the engines from npm at build time, so the 74 MB is never committed to git. It splits the large files into 20 MiB parts and patches the LibreOffice worker in three documented places: quieter logs, add fonts, report memory.
- Engine loader: downloads the parts with real byte progress, stores them in the browser cache, joins and unpacks them, then runs LibreOffice in a Web Worker.
- Hindi and Gujarati: Noto Sans Devanagari and Gujarati (OFL-1.1, 0.9 MB) are written into LibreOffice before it starts. LibreOffice ships with no Indic fonts, which is why both were blank without this. I recommend always loading them with the engine: 0.9 MB on top of 74 MB, and fonts cannot be added after the engine has started.
- Test page: `/word-to-pdf/lab/`. It runs every test file through both engines, lets you test your own file, and builds a copyable report.
- Test files: `tests/fixtures/`, made by `npm run fixtures`, all invented content.

## Decisions I made (please confirm or overrule)

1. **The engine lives inside `/word-to-pdf/`.** LibreOffice needs cross-origin isolation for every worker script it starts, and on GitHub Pages only the service-worker folder gets it. The brief already scopes isolation to `/word-to-pdf/`, so the engine sits there too.
2. **No Quick mode** (see the recommendation).
3. **`.doc` is accepted**: it converted correctly here. I'll test more real `.doc` files in Phase 2.

## Licences found so far

| Part | Licence | OK? |
|---|---|---|
| `@bentopdf/libreoffice-wasm` 2.3.1 (LibreOffice) | MPL-2.0 | Yes. MPL needs our changes to its files published, which the patched worker is (it's served as readable source with a change note). **To check in Phase 2:** the wider BentoPDF app is AGPL. The npm package says MPL-2.0; I'll confirm the worker file isn't AGPL code before launch. |
| Fonts inside LibreOffice (Liberation, Carlito, Caladea, DejaVu, Noto, Amiri and others) | OFL-1.1 / Bitstream Vera / similar | Yes. The full list goes on `/licenses/` in Phase 5. |
| Noto Sans Devanagari, Noto Sans Gujarati | OFL-1.1 | Yes |
| `docx-to-pdf-wasm` 0.1.0 | MIT | Yes (but not recommended) |
| `coi-serviceworker` 0.1.7 | MIT | Yes |
| Astro | MIT | Yes |
| `docx` (test files only) | MIT | Yes |

## Your phone test (5 minutes)

1. Open the live lab link on your phone (Wi-Fi recommended: 74 MB).
2. Tap **Run all test files** and wait for "All tests finished".
3. Tap **Copy report** and paste it to me with the phone model.
4. Download one or two PDFs and check that they open and look right.

Please test on at least one Android and one iPhone if you can.
