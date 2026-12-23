# Shongken PDF: build brief

You are the designer, content writer and developer on this project. I am Aman, a UI/UX designer. I judge the design and the results; you own the code. Explain technical choices to me in plain language.

**Repo:** https://github.com/aman74228/shongken-pdfword.git (public, contains only a README)

## Start here

1. Clone the repo. Save this whole brief as `CLAUDE.md` in the root so every later session follows it.
2. Install these skills, and read each one's files before using it:
   - `npx skills add anthropics/skills` (choose `frontend-design`)
   - `npx skills add vercel-labs/agent-skills` (choose `web-design-guidelines`)
3. Ask me up to 5 questions if anything here blocks you.
4. Do **Phase 0 only**, then stop and show me the results.

Work one phase at a time. At the end of each phase: run the checks, commit, push, give me the live link, list what does not work yet, and wait for my go-ahead.

## What we are building

A free website that converts Word to PDF and PDF to Word, as easy to use as iLovePDF: choose a file, convert, download. No sign-up.

- It is the first product under my brand **Shongken**. More products will follow, so keep brand colours, type and shared components separate from PDF-specific code.
- Product name: **Shongken PDF**. Shongken is the parent brand.
- No logo. Use the name as plain text, set in the site font. Do not draw a symbol. For the favicon, use a plain letter S in the same font.
- Audience: India first, and global. Language: English.
- Goals: search traffic, later income from ads, and a portfolio piece.

## Hard rules

1. **Zero cost.** No paid service, trial or API key.
2. **Files never leave the user's device.** All conversion runs in the browser. No backend, upload, database, account or analytics for now.
3. **No third-party services.** Open-source libraries are fine, but bundle and serve them from our own site. No CDN scripts, Google Fonts links or embeds.
4. **Licences must allow commercial use.** MIT, Apache-2.0, BSD and MPL-2.0 are fine. Do not use AGPL or GPL packages (this rules out MuPDF, PyMuPDF and Ghostscript). List all licences on a `/licenses/` page.
5. **Never invent proof.** No fake reviews, ratings, user counts, client logos or certifications.
6. **Never fail silently.** If a conversion may lose something, tell the user before they download.
7. The repo is public: never commit secrets or real personal documents.

## Tech stack

- **Astro** static site with TypeScript. Plain HTML by default, JavaScript only where a tool needs it.
- CSS variables for design tokens. Tailwind is optional; pick one approach and stay with it.
- Conversion runs in **Web Workers** so the page never freezes.
- Deploy with GitHub Actions to GitHub Pages at `https://aman74228.github.io/shongken-pdfword/`.
- Keep the site URL, base path and an `INDEXABLE` switch in one config file. Every link and asset must work under the sub-path now and at the root of a .com later.
- While on the temporary link, `INDEXABLE` is off: add a `noindex` meta tag to every page.
- Keep the build portable. GitHub Pages does not allow running an online business, so we will move to Cloudflare Pages before adding ads. Cloudflare limits each file to 25 MiB.

## Conversion engines

### Word to PDF

Findings so far. Treat them as a starting point and verify them:

| Engine | Size | Result |
|---|---|---|
| `docx-to-pdf-wasm` 0.1.0 (MIT) | about 1 MB compressed | Tested in Node. Very fast; headings, tables and colours were good. It **lost Hindi, Gujarati, the ₹ sign, bullet symbols and page numbers.** |
| `@bentopdf/libreoffice-wasm` 2.3.1 (MPL-2.0) | about 77 MB compressed, 250 MB unpacked | Full LibreOffice. **Not yet tested in a browser.** Has Calibri and Cambria look-alike fonts. I found no Gujarati font in its file list. |

Plan:
- Use LibreOffice as the main engine if Phase 0 proves it works. Load it only after the user picks a file, show real download progress, and cache it so it downloads once.
- Split the large files into parts under 25 MiB and join them in the browser.
- Add open-licensed Noto fonts for Devanagari and Gujarati. Load them only when the document needs them.
- It needs a cross-origin isolated page (COOP and COEP headers). GitHub Pages cannot set headers, so self-host `coi-serviceworker` (MIT). Scope it to `/word-to-pdf/` only, because isolation can block ads elsewhere. On Cloudflare, use a `_headers` file instead.
- On phones or with data saver on, state the download size and ask before starting.
- Offer the light engine as "Quick mode" only when a pre-check finds nothing it is known to lose.
- Accept `.docx`. Accept `.doc` only if LibreOffice handles it reliably.

### PDF to Word

- Read with `pdfjs-dist` (Apache-2.0) and write with `docx` (MIT).
- Rebuild real, editable paragraphs: join lines, detect headings from font size, keep bold, italic, colour, alignment, lists, images, links and page breaks. Rebuild simple ruled tables.
- Do not paste page screenshots into Word and call it converted.
- Detect scanned PDFs and say clearly that there is no text to convert yet.
- Ask for the password on locked PDFs. Never try to break one.
- Show a short note that complex layouts may need touch-ups.

## Design direction

My references, for feel only:
- https://overtake-wbs.framer.website/ : big rounded panels, large tight headline, an icon pill set inside the headline
- https://buzzy-marketing.framer.website/ : floating white nav pill, warm off-white background, friendly and bold
- https://growth-agency-website.framer.website/ : restraint, quiet secondary text, precise spacing, clean dark theme

**Make an original design.** Do not copy their layouts, text, images, logos or code.

The palette is **dark purple, black and purple**. This is my decision, so do not swap the hues. You may fine-tune the shades if you can explain why.
- Page background, black `#0B0910`
- Large panels, dark purple `#1F1136`
- Main action, purple `#7B3FF2` with white text. Use it for one main action per screen.
- Text `#F6F3FB`, secondary text `#B5ABC6`
- Links, focus rings and small highlights on dark, light purple `#C9B6FF`. Do not use `#7B3FF2` for small text or thin lines on dark: the contrast is too low.
- File picker card, white `#FFFFFF`, with ink `#0B0910` and secondary text `#5D5470`. It is the brightest thing on the page, so the eye goes straight to it.
- Word tint `#DCE8FF`, PDF tint `#FFE1DB`, used only on that white card to identify file types
- Keep all colours flat. Purple on black easily looks like a generic AI or crypto site, so no purple gradients, neon glows, blurred orbs, grid backgrounds or gradient text.
- Font: Schibsted Grotesk, self-hosted. Headline 72 to 88px on desktop, 40 to 44px on mobile, tight letter spacing. Body 17 to 18px.
- Panels 28 to 32px radius, buttons fully rounded, spacing in multiples of 8

**Signature moment:** the homepage headline holds a small pill in which a Word page folds and becomes a PDF page. Use the same motion as the conversion progress state, so the brand idea and the product are one thing. This is the only showy animation.

Rules:
- The tool comes first. The file picker is fully visible without scrolling at 1440x900 and 390x844.
- No stock photos, gradient blobs, glass effects, emoji icons or rows of identical feature cards.
- Other motion is 150 to 250ms and explains a change. Respect `prefers-reduced-motion`.
- One dark theme for launch. No theme switch. Long reading pages (Privacy, Terms, guides) may use a white content panel.

## Tool page flow

One screen, changing state in place:

1. **Empty:** large drop area, "Choose Word file" button, accepted types, and "Your file stays on your device".
2. **Selected:** file name, size, page preview if possible, remove, "Convert to PDF".
3. **Working:** real stages ("Getting the converter ready 34%", "Converting"), with cancel.
4. **Done:** start the download automatically, plus a clear "Download PDF" button, file size, and "Convert another".
5. **Error:** what happened and what to do next. Cover wrong type, empty, corrupt, locked, too large, out of memory, offline and unsupported browser.

Support drag and drop, click, keyboard and several files in a row. Keep the original file name with the new extension. Set the file-size limit from real testing, not a guess. A file chosen on the homepage carries over to the tool page; if it is held in browser storage for that, delete it as soon as it is read.

## Pages

- **Home:** headline, file picker with a Word to PDF / PDF to Word switch, all tools, how your files stay private, three steps, FAQ, footer
- **/word-to-pdf/** and **/pdf-to-word/**
- **About, Privacy, Terms, Contact, Licences, 404**
- **Phase 4 tools:** merge, split, rotate and reorder pages, JPG to PDF, PDF to JPG

Only show tools that work. No "coming soon" cards.

## Writing

Write like a helpful person: short sentences, plain words, active voice, sentence case. Say what happens ("Your file is converted in your browser, so it is never uploaded"), not slogans. Avoid "seamless", "effortless", "unleash", "powerful" and "revolutionary". A button keeps the same name through the whole flow. Use my draft only as a starting point: **"Word to PDF. Nothing uploaded."**

## SEO

- One search intent per page. Unique title, meta description, H1 and canonical URL.
- Server-rendered text on every page: the tool, how to use it, what converts well, known limits, and 4 to 6 real questions.
- Structured data: `WebSite`, `WebApplication`, `BreadcrumbList`. No rating markup.
- XML sitemap, robots.txt, Open Graph images, descriptive internal links, clean URLs.
- No doorway pages. A page such as "compress PDF to 100KB" exists only when the tool on it really does that job.
- Targets on mobile: Lighthouse 95+ in all categories on the home and tool pages with `INDEXABLE` on, LCP under 2.5s, CLS under 0.1, under 100 KB of JavaScript before a file is chosen.

## Quality checks

Create test files yourself in `/tests/fixtures`: a resume, an invoice with ₹ and a table, a long report with header, footer and page numbers, Hindi and Gujarati text, images, landscape pages, a scanned PDF, a locked PDF and a corrupt file.

- Test real conversions with Playwright in Chromium, Firefox and WebKit. Open the output and check its pages and text, not just that a file downloaded.
- Render the output to images and look at it.
- Confirm in the network log that no file data is sent anywhere.
- Meet WCAG 2.2 AA: keyboard use, visible focus, contrast, and status messages read out by screen readers.
- Check at 360, 390, 768, 1024 and 1440px widths.

## Phases

- **Phase 0, proof:** set up the project and deployment. Build one plain test page that runs both Word to PDF engines on the test files. Report quality, download size, time, memory, and which browsers and phones work. Include side-by-side images against desktop LibreOffice. Recommend one approach. If LibreOffice fails in the browser, stop and give me the options.
- **Phase 1, design:** tokens, type, components and the homepage with the signature moment. Show me desktop and mobile screenshots.
- **Phase 2:** Word to PDF, complete.
- **Phase 3:** PDF to Word, complete.
- **Phase 4:** the extra tools.
- **Phase 5:** remaining pages, writing and SEO.
- **Phase 6:** full checks, then a checklist for moving to Cloudflare Pages and the .com domain.

Begin with Phase 0.

---

## Working notes (kept up to date by Claude)

- **Workflow:** develop on a `claude/...` branch, open a PR into `main` at the end of each phase; Aman merges; GitHub Actions deploys `main` to Pages. Aman tests real phones on the live lab page.
- **Brief wins over skill defaults:** e.g. web-design-guidelines says Title Case; this brief says sentence case.
- **Engine location:** LibreOffice files are served from `/word-to-pdf/engine/` because only `/word-to-pdf/` is cross-origin isolated (coi-serviceworker scope) and every worker script must be inside it.
- **Engines are built, not committed:** `scripts/prepare-engines.mjs` copies them from npm into `public/` (gitignored), splits files into 20 MiB parts, patches the LibreOffice worker.
- **Always pre-check files before LibreOffice** (`src/lib/engines/precheck.ts`): it hangs on corrupt zips and turns empty or text files into PDFs.
- Phase 0 results: `docs/phase-0/REPORT.md`.
- **Deploys:** GitHub Pages source is "GitHub Actions"; every merge into `main` deploys. Claude cannot re-run or dispatch workflows here, so a failed deploy is restarted by a new commit to `main` or by Aman clicking "Re-run failed jobs".
- **coi-serviceworker on iPhone:** always set `window.coi = { coepCredentialless: () => false }` before loading it. Its default asks Safari for COEP "credentialless", which iOS Safari lacks, so the page never isolates (seen on iPhone 15, iOS 26.6.2).
- **Design changes Aman approved after Phase 1 (these override the brief):**
  - The page mixes dark and light sections. Light bands use `--color-paper` #F5F2FB. There is no theme switch.
  - The Word, PDF and lavender tints may be used anywhere, not only on the white card.
  - More motion is fine: entrance and scroll reveals with Motion (MIT, `motion` package). Always respect reduced motion: `html.motion-on` hides reveal items only while the script runs.
  - The hero headline is "Word ⟷ PDF, and back." with "Your file never leaves your device." Don't use "Nothing uploaded".
- **Word to PDF (Phase 2):** files limited to 30 MB (40 MB of photos runs the 1 GB engine out of memory). LibreOffice cannot open password-locked .docx, so `src/lib/office-decrypt.ts` unlocks them in the browser first (agile encryption, WebCrypto). Results: `docs/phase-2/REPORT.md`.
- **Autonomy (Aman, Phase 2):** Aman asked Claude to carry on through Phase 5 without asking, merge each phase itself, and then write a plain-English Word report of all phases.
- **PDF to Word (Phase 3):** `src/pdf/pdf2word/` (extract with pdf.js → layout → docx in a worker). The pdf.js worker is patched by `scripts/patch-pdfjs.mjs` (ActualText for Hindi/Gujarati, Promise.withResolvers for old Safari); keep the patch when upgrading pdf.js. Limit 100 MB. Quick Node check: `tests/p2w/run.sh file.pdf` then `python3 tests/p2w/dump.py tests/output/p2w/file.docx`. Results: `docs/phase-3/REPORT.md`.
- **Tool pages** use `src/pdf/components/ToolPage.astro` (hero + how-to + limits + FAQ + JSON-LD) and the shared card styles in `tool-card.css`. Tool list for nav/footer/homepage: `src/pdf/nav.ts`.
- **Page tools (Phase 4):** pdf-lib (MIT) in `src/pdf/pages/ops-worker.ts`; helpers in `src/pdf/pages/common.ts` (pdf.js loader, locked-file check, problems text, range parser). UI: `FileListTool.astro` (merge, jpg-to-pdf) and `PageGridTool.astro` (split, rotate, organize, pdf-to-jpg). Zips via `src/lib/zip-write.ts`. Limits 200 MB per PDF, 50 MB per picture. Test: `node tests/e2e/page-tools.mjs <url> <browser>`. Results: `docs/phase-4/REPORT.md`.
- **Site pages (Phase 5):** reading pages use `src/pdf/components/ReadingPage.astro`; footer columns come from `footerGroups()` in `src/pdf/nav.ts` (also feeds `sitemap.xml`). `/licenses/` is generated from node_modules by `src/pdf/licenses.ts`: add any new client-side package there. Share pictures: `node scripts/make-og.mjs` → `public/og/`. SEO check: `python3 tests/seo-audit.py` after a build. Results: `docs/phase-5/REPORT.md`.
- **Autonomy ended after Phase 5.** From Phase 6 on, ask Aman before big decisions again.
- **Cloudflare (Phase 6):** `SITE_URL=https://domain npm run build:cloudflare` builds at the root with indexing on. Every build runs `scripts/write-headers.mjs` → `dist/_headers` (strict CSP; COOP/COEP only on `/word-to-pdf/*`). LibreOffice needs `'unsafe-eval'`, so `/word-to-pdf/*` detaches the main CSP (`! Content-Security-Policy`) and sets its own. Loosen the CSP before adding ads. Test locally with `npx wrangler pages dev dist`. Move guide: `docs/phase-6/CHECKLIST.md`.
- **Contact:** Aman approved showing aman74228@gmail.com on `/contact/`.
- **Extra checks:** `node tests/e2e/a11y.mjs <url> <browser>` (axe + keyboard) and `node tests/e2e/phones.mjs <url>` (iPhone 15 / Pixel 7 emulation). Results: `docs/phase-6/REPORT.md`.

---

## Photo tool rules

From the photo tool brief (`docs/photo-tool-brief.md`). Work on branch `photo-tool`; never push to `main` or the PDF branch.


### Privacy
1. **Nothing leaves the user's device.** All image work runs in the browser. No uploads, no server, no database, no accounts.
2. **Store nothing.** No saving photos, names or dates of birth in browser storage. Clear image data from memory when the user leaves or clicks "Start again".
3. No analytics, trackers or third-party scripts for now. Every library is bundled and served from our own site.
4. Never commit real people's photos to the repo, including mine or my family's. Test images must be generated or clearly licensed for this use, and listed in `/licenses/`.

### Legal and trust
5. **Never look official.** Do not use the Government of India emblem, state emblems, or any exam body's logo, colours or seal. Never use words such as "official", "government approved" or "NTA tool". Every page says: "Shongken is independent and not linked to any exam body or government."
6. **Never promise acceptance.** Do not say "guaranteed", "100% accepted" or "will pass verification". Say what the tool checks, and tell users to confirm with the official notice.
7. **Honest edits only.** Crop, resize, rotate, compress, brightness, contrast, white background, and adding the name and date only when a notice asks for it. Never change a face, skin, age or features, never smooth or beautify, and never edit text or numbers on ID documents.
8. Never invent proof: no fake reviews, ratings, user counts, testimonials or "trusted by" claims.
9. Do not copy competitors' text, layouts, images, icons or code. Learn from their features only.
10. Licences must allow commercial use (MIT, Apache-2.0, BSD, MPL-2.0, OFL). **No AGPL or GPL**, which rules out `@imgly/background-removal`. Add every package to `/licenses/`.

### Accuracy of exam rules
11. **Only take requirements from official sources:** the exam body's own notice, information bulletin or website (for example nta.ac.in, ssc.gov.in, upsc.gov.in, ibps.in, indiapost.gov.in), or for visas the government's own page.
12. **Never take requirements from memory, blogs, coaching sites or competitor tools.** If the official source is not found, the preset does not ship.
13. Every preset records: the source link, document name, page number, the exact wording quoted, the year of the notice, and the date checked.
14. If this year's notice is not out yet, say so on the page: "Based on the 2026 notice. We will update when the 2027 notice is out."
15. Requirements are fetched by you **while building**, never by visitors' browsers. Read only public pages, slowly, one at a time; obey robots.txt, do not log in, and do not bypass captchas or blocks. If a site blocks you, stop and give me the link to download myself.

### Content and SEO
16. One search intent per page. No doorway pages: a page exists only if its tool is preset to exactly that job and its text is unique to it.
17. No keyword stuffing. Write for people first.

### Scope
18. Do not change the PDF tools, their URLs or the domain setup in this branch, except shared components I approve.
19. Do not add a paywall, watermark or download limit. Full quality is free.


### Photo tool working notes (kept up to date by Claude)

- **Branch:** `photo-tool`, created from the PDF work. Never push to `main` or other branches.
- **Requirements data:** `src/data/photo-specs.ts`. `npm run test:specs` fails if an entry lacks an official source, quote or check date, or cites a non-official domain. Keep kB numbers exactly as the notice writes them.
- **Fetching notices:** use plain `curl` (a custom User-Agent gets blocked by NTA's CDN). NTA, SSC and UPSC PDFs live on `cdnbbsr.s3waas.gov.in`. GATE and Passport Seva pages need a headless browser to render. SSC, IBPS and RRB reset connections from this server; SBI refuses non-browser downloads: ask Aman for the PDFs.
- Phase 0 results: `docs/photo-tool/phase-0/REPORT.md`.
- **Sources folder:** Aman's downloaded notices go in `docs/photo-tool/sources/` (gitignored, never committed). UPSC sizes are behind the upsconline.nic.in login; RRB notices are on regional RRB sites that reset our connection.
- **Phase 1 code:** engine in `src/photo/engine/` (bytes, plan, check, target, signature, image), UI in `src/photo/ui/` and `src/photo/components/PhotoTool.astro`.
- **Spec fields:** `sizePreferred` (SBI/IBPS "preferred" pixels and DPI: we make them, Check my file only warns); `kb.min` may be absent (GDS "not exceeding"); DPI is checked only when the notice sets it (`dpiRequired`). Ink uploads (signature, left-thumb, declaration) get the paper clean-up (`isInk`).
- **Styles for script-built elements** (chips, spec panel) need `:global(...)` in the component's scoped CSS.
- **Photo checks:** `npm run test:photo`; `node tests/e2e/photo-all-presets.mjs <url> <browser>` (every preset + network log); `python3 -I tests/photo-site-audit.py [dist] [base] [site]` (sitemap, robots, structured data, orphans); `node tests/e2e/photo-tool.mjs <url> <browser> [--phone]`; `node tests/e2e/photo-a11y.mjs <url> <browser>`; screenshots `node tests/e2e/photo-shots.mjs <url> <out-dir>`. Firefox/WebKit may need `node /opt/node22/lib/node_modules/playwright/cli.js install --with-deps firefox webkit` in a fresh container.
- Phase 1 results and the cross-exam differences: `docs/photo-tool/phase-1/REPORT.md`.
- **Photo pages (Phase 2):** every page is defined in `src/photo/pages.ts` (text, preset, FAQ, related links) and drawn by `src/photo/components/PhotoPage.astro` via `src/pages/[photo].astro` and `src/pages/exam-photo-resizer/[slug].astro`. Page text takes numbers from the data file through helpers (`kb()`, `px()`, `year()`); never type a number by hand. Footer column: `PHOTO_LINKS` in `src/pdf/nav.ts`. Test: `node tests/e2e/photo-pages.mjs <url> <browser>`. Results: `docs/photo-tool/phase-2/REPORT.md`.
- **Autonomy (Aman, 21 Dec 2026):** carry on through the remaining photo phases, take decisions alone, and write a report. Push only to `photo-tool`.
- **Photo extras (Phase 3):** white background in `src/photo/engine/background.ts` (MediaPipe files copied to `public/photo-engine/` by `prepare-engines.mjs`; model committed in `src/photo/models/`), print sheets `sheet.ts`, strip `strip.ts`. Test: `node tests/e2e/photo-extras.mjs <url> <browser> [--photo file.jpg]` (headless Firefox has no WebGL, so the background part is skipped there).
- **Photo share pictures:** `node scripts/make-photo-og.mjs` → `public/og/photo-*.png` (re-run after changing page titles or data).
- **Shared header (23 Dec):** `src/brand/components/Header.astro` on every page; lists in `src/pdf/nav.ts` (`HEADER_PHOTO_TOOLS`, `HEADER_POPULAR`). Test: `node tests/e2e/header.mjs <url> <browser>`. Notes: `docs/site-header/REPORT.md`.
- **Lighthouse:** not in package.json; `npx lighthouse <url> --chrome-flags="--headless=new --no-sandbox"` on the Cloudflare build.
- **Phase 4:** UK visa, US visa, TNPSC Group 4, Gujarat OJAS, GPSC presets and a SAT checklist page (no preset). Status, flags and missing sources in `docs/photo-tool/phase-4/REPORT.md`. Spec extras: `stripShare` and `fileName` (TNPSC), `compressionMax` (US). A spec with only `minPx` gets 1.5 × the minimum; a cm-only spec (`plan.printSize`) may shrink to 150 DPI (never under `MIN_PRINT_WIDTH`, 200 px) with the DPI following. A kB floor we derive ourselves (`plan.kbMinOurs`, US visa) only warns in Check my file. Test: `node tests/e2e/photo-phase4.mjs <url> <browser>`. Merge plan: `docs/photo-tool/phase-5/CHECKLIST.md`. Summary: `docs/photo-tool/REPORT.md`.
