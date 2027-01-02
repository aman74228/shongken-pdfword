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
- No logo. Use the name as plain text, set in the site font. Do not draw a symbol. For the favicon, use a plain letter S in the same font. **Superseded (Aman, 2 Jan 2027):** the Shongken logo (see working notes).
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

**UI refresh (Aman, Dec 2026): Notion's calm plus Stripe's polish.** This replaces the earlier dark purple and black direction, Schibsted Grotesk and the "do not swap the hues" rule. Full brief: `docs/ui-redesign-brief.md`.

- **From Notion:** a white page, warm greys, near-black text, quiet surfaces and lots of space. Calm and trustworthy.
- **From Stripe:** confident large headlines, precise alignment, crisp detail, the sense of a serious global company.
- **Result:** professional, modern and clean; simple enough for a student or parent on a cheap phone.
- **Purple stays only as a thin thread:** buttons, links, focus rings and small highlights. Everything else is white, warm grey and near-black.
- Look at stripe.com and notion.com for feel only. **Do not copy** their layouts, text, illustrations, icons or code.
- **The tool comes first.** The file picker is fully visible without scrolling at 1440x900 and 390x844.

## Design system

### Colour
| Token | Value | Use |
|---|---|---|
| `bg` | `#FFFFFF` | Page |
| `surface` | `#F7F7F5` | Soft section bands, tool option backgrounds |
| `surface-2` | `#F1F1EF` | Hover on surfaces, selected chips |
| `border` | `#E9E9E7` | All dividers and card borders |
| `border-strong` | `#D3D3CF` | Inputs, drop zone outline |
| `text` | `#191919` | Headings and body |
| `text-muted` | `#6B6B6B` | Secondary text |
| `accent` | `#6E3BEA` | Primary buttons (white text), links |
| `accent-hover` | `#5B2BD6` | Button hover |
| `accent-tint` | `#F3EEFF` | Selected states, small badges |
| `success` | `#0F7B3F` on `#E8F5EE` | Pass messages |
| `warning` | `#8A5A00` on `#FFF6E0` | Warnings, "Our choice" notes |
| `error` | `#B42318` on `#FDECEA` | Fail messages |

Check every text and background pair for WCAG 2.2 AA contrast and adjust shades if one fails. Explain any change.

### Type
- **Inter**, self-hosted (SIL OFL), one family for everything. Use tabular numbers for sizes and KB values.
- Desktop: H1 56 to 64 px, weight 600, letter spacing -0.03em, line height 1.05. H2 36 to 40 px. H3 20 to 22 px.
- Phone: H1 36 to 40 px, H2 28 px.
- Body 17 px, line height 1.6. Small text 14 px. Never below 13 px.
- Keep the Devanagari and Gujarati fonts the Word to PDF engine needs; this change is only for the site's own text.

### Shape and space
- Spacing in multiples of 8. Page width 1200 px max, 24 px side padding on phones.
- Radius: cards 12 px, inputs and buttons 10 px, chips fully rounded.
- Borders do the work, not shadows. One soft shadow is allowed only for dropdown menus and the tool card on desktop.
- Section rhythm: white section, soft grey band, white section. Never two grey bands in a row.

### Icons
- One open-source line icon set (Lucide, ISC licence), bundled locally, 1.5 px stroke, 20 px. List it in `/licenses/`.
- One icon per tool, used the same way everywhere (menu, tool grid, tool page header).

### Motion
- Hovers and state changes 150 to 200 ms, ease-out. Respect `prefers-reduced-motion`.
- Keep one signature moment: the Word page folding into a PDF in the homepage hero, redrawn in the new style (line art, near-black with one purple accent). Nothing else animates on its own.

### Never
- No dark sections, purple backgrounds, gradients, glows, blurred blobs, glass effects or gradient text.
- No stock photos, emoji icons or illustrations of people.
- No fake proof: no ratings, user counts, testimonials or "trusted by" logos.

Added after the contrast check: `border-input` `#8C8C88` for text fields and checkboxes (3.4:1 on white; `border-strong` is only 1.5:1, and WCAG 1.4.11 needs 3:1 for a field's outline). The drop zone keeps `border-strong`, because its button is the control.

### Components

1. **Header:** white, sticky, thin bottom border. "Shongken" wordmark in Inter 600. "PDF tools" and "Photo tools" dropdown menus with an icon and one-line description per tool, plus "Questions". On phones, one "Menu" button opening a full-screen list. Keyboard and screen reader accessible, closes on Escape and outside click, real links.
2. **Tool card:** white, 12 px radius, thin border. Segmented control for modes (Word to PDF / PDF to Word, Make my file / Check my file). Drop zone with a dashed `border-strong` outline that turns purple on drag-over. One purple primary button per state.
3. **Spec summary:** one line of key facts in tabular numbers, then "Details and sources" collapsed. The "Our choice" and conflict notes use the warning style, normal weight.
4. **Result states:** pass, warning and fail rows with an icon and plain text, using the status colours above.
5. **Tool grid:** cards with icon, name and one line, grouped under "PDF tools" and "Photo and signature tools". The whole card is the link; on hover the border darkens and the arrow moves 2 px.
6. **Privacy strip:** a soft grey band with a lock icon and three short facts: "Files never leave your device", "No sign-up", "Free".
7. **FAQ:** accordion with thin dividers, plus and minus icons.
8. **Footer:** white with a top border, four columns (PDF tools, Photo tools, Exams and visas, Company), the independence disclaimer, and the licences link.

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
- **Superseded by the UI refresh (Dec 2026); kept for history.** Design changes Aman approved after Phase 1:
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
- **Cloudflare (Phase 6):** `DOMAIN=https://domain npm run build:cloudflare` builds at the root with indexing on. Every build runs `scripts/write-headers.mjs` → `dist/_headers` (strict CSP; COOP/COEP only on `/word-to-pdf/*`). LibreOffice needs `'unsafe-eval'`, so `/word-to-pdf/*` detaches the main CSP (`! Content-Security-Policy`) and sets its own. Loosen the CSP before adding ads. Test locally with `npx wrangler pages dev dist`. Move guide: `docs/phase-6/CHECKLIST.md`.
- **UI refresh:** branch `ui-refresh` (never push to `main`; the domain move is 7–10 January). New system in `src/brand/ui/` (tokens.css, base.css, components.css, Icon, Header, Footer, FoldMark, ToolGrid, PrivacyStrip, Faq) with layout `src/layouts/Shell.astro`; shown on `/design-system/` (noindex, not in the sitemap). Phase D removed the old design (`Base.astro`, `src/brand/styles/`, old Header/Footer, Schibsted, `motion`): every page now uses Shell. Share pictures share `scripts/og-style.mjs`. Icons: Lucide via `Icon.astro` (inlined at build, 1.5 px non-scaling line); one icon per tool in `TOOL_ICONS` (`src/pdf/nav.ts`). Phase B (homepage + new header on every page): old-design pages load `src/brand/ui/palette.css` + `core.css` (no token names that clash with the old ones); the header uses only those and its own class names (`nav-item`, `hchip`, `hbtn`), so it looks the same on old and new pages. The header is sticky, so `html { scroll-padding-top: 80px }`. Phase C: `ToolPage.astro` and `PhotoPage.astro` run on Shell (breadcrumb, icon, H1, intro, card; then steps, limits or rules table, FAQ, related tools); on phones every tool page shows breadcrumb + H1, then the card, then the intro (Choose button in view at 390 × 844; checked by ui-system); related tools and the exam list use ToolGrid cards. Design-system result rows are `.result-row`/`.result-list` (tools own `.result`). Test: `node tests/e2e/ui-system.mjs <url> <browser> [--update]` (also sweeps every sitemap page at 5 widths; screenshot baselines in `tests/visual/baseline/`, Chromium). Results: `docs/ui-refresh/`.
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
- **Shared header (23 Dec):** now `src/brand/ui/Header.astro` on every page; lists in `src/pdf/nav.ts` (`HEADER_PHOTO_TOOLS`, `HEADER_POPULAR`). Test: `node tests/e2e/header.mjs <url> <browser>`. Notes: `docs/site-header/REPORT.md`.
- **Lighthouse:** not in package.json; `npx lighthouse <url> --chrome-flags="--headless=new --no-sandbox"` on the Cloudflare build.
- **Phase 4:** UK visa, US visa, TNPSC Group 4, Gujarat OJAS, GPSC presets and a SAT checklist page (no preset). Status, flags and missing sources in `docs/photo-tool/phase-4/REPORT.md`. Spec extras: `stripShare` and `fileName` (TNPSC), `compressionMax` (US). A spec with only `minPx` gets 1.5 × the minimum; a cm-only spec (`plan.printSize`) may shrink to 150 DPI (never under `MIN_PRINT_WIDTH`, 200 px) with the DPI following. A kB floor we derive ourselves (`plan.kbMinOurs`, US visa) only warns in Check my file. Test: `node tests/e2e/photo-phase4.mjs <url> <browser>`. Merge plan: `docs/photo-tool/phase-5/CHECKLIST.md`. Summary: `docs/photo-tool/REPORT.md`.

---

## Trends rules

From the Trends brief (`docs/trends-brief.md`). Work on branch `trends`; never push to `main` (the domain move is 7–10 January).

1. **Honest wording about data.** Say exactly what was measured. Until Google Trends data is added, never write "India searched". Write "views on Wikipedia in India" or "trending on YouTube in India". Every chart names its source.
2. **Only official, allowed data sources** (listed in the brief). Never scrape Google, Instagram, X or any site that forbids it. Respect each source's terms, rate limits and required User-Agent.
3. **No money anywhere.** No betting, wagers, prizes, rewards or paid entry in the game or Trend Calls. Points only, kept on the visitor's own device.
4. **No made-up explanations.** The site shows facts automatically (rank, views, growth). A "Why it's rising" line appears only when Aman has written and checked it. Do not call any AI service to write explanations.
5. **Keep it safe.** Exclude from the game, Trend Calls and the "India this week" highlights anything about deaths, disasters, crimes, violence, adult content, individual private people, communal or religious conflict, and elections. They may still appear in a plain list only if a rule allows it; when unsure, leave them out. Keep a blocklist file and a manual "hide" list Aman can edit.
6. **No thin pages in Google.** A trend page is indexable only when it has Aman's written explanation. All other trend pages are `noindex`.
7. **Secrets stay secret.** The repo is public. API keys live only in GitHub Actions secrets, never in code, logs, built files or the browser.

### Trends working notes (kept up to date by Claude)

- **Code:** `src/trends/` (types, config, http, math, classify, slug, build, store, `sources/` for Wikimedia and YouTube; a new source adds a `ListInfo` in `sources/index.ts` and a fetcher). Daily job: `scripts/trends/update.ts` (`--dry-run`, `--fixtures DIR`, `--today`, `--backfill N`, `--data DIR`). Workflow: `.github/workflows/trends.yml` (schedule runs only from `main`; pushes run tests plus a fixture dry run).
- **Data:** `data/trends/daily/` (one file per day), `monthly/`, `wikidata-items.json`, `wikidata-types.json`, `wiki-sites.json` (caches), `latest.json` (what pages read), all on the `trends-data` branch. Editable rules (on `main`): `data/trend-categories.json`, `trend-wikidata.json`, `trend-blocklist.json`, `trend-hide.json`, `trend-notes.json`, `trend-calls.json`; guide in `docs/trends-editing.md`.
- **Lists:** `wiki-in` is Wikimedia "top per country" for India (counts are privacy ceilings, `views_ceil`); `wiki-hi` … `wiki-ml` are Indian-language Wikipedias from readers anywhere (never call them "in India"); `yt-in*` are YouTube mostPopular for India (values are views gained per day; rows deleted after 30 days per YouTube terms).
- **Wikimedia needs our User-Agent with the contact link**; without it the API answered 429. One request at a time, 1.1 s apart.
- **Tests:** `npm run test:trends` (synthetic fixtures in `tests/trends/fixtures/`, made by `node tests/trends/make-fixtures.ts`; never live APIs). Dry run: `npm run trends:dry-run`.
- Phase 1 results: `docs/trends/phase-1/REPORT.md`.
- **Decisions (Aman, 31 Dec):** safety comes from Wikidata (`src/trends/wikidata.ts`, rules in `data/trend-wikidata.json`, 50 titles per request, cached 30 days; types walked up P279 four levels). Died in the last 60 days, disasters, crime: left out. Elections, parties, politicians: `listOnly` (full list only; `topRising` returns `ok` only). No Wikidata item: unchecked, left out. Words in `trend-blocklist.json` are the backup for every language. A rise needs 2+ days above 1.5× normal (`minRisingDays`). Non-articles dropped by each wiki's own namespaces (siteinfo, `wiki-sites.json`). Optional `WIKIMEDIA_TOKEN` secret sent as Bearer to Wikimedia hosts only.
- **Data branch:** the workflow runs from `main` and commits only to `trends-data` (`data/trends/` there; gitignored elsewhere). It never deploys. Phase 2 builds will read from `trends-data`. Locally: `git worktree add ../td trends-data` and `--data ../td/data/trends`.
- **Wikimedia and Wikidata throttle this cloud container** (HTTP 429 on everything). Real fetches only work on GitHub's runners. `--offline` recomputes from saved data; `node scripts/trends/review.ts --data DIR` prints the top 30 and what was left out with the reason.
- **Trends pages (Phase 2):** `/trends/` (`src/pages/trends/index.astro`: "Biggest rises" + categories per list, source select and category chips), `/trends/[slug]/` (chart, stats, PNG/CSV download, cite box; noindex unless `trend-notes.json` has a note), `/trends/all/` (full list, politics included, noindex), `/trends/methodology/`, CSV at `/trends/csv/<slug>.csv`. Data helpers `src/trends/site.ts`; UI in `src/trends/ui/` (TrendChart, Sparkline, TrendCard, TrendsLayout, png.ts). Build reads `TRENDS_DATA_DIR` (default `data/trends`); `deploy.yml` checks out `latest.json` from `trends-data` and also rebuilds after each successful "Trends data" run. Hide a topic in every language with its Wikidata ID in `trend-hide.json` `qids`. Tests: `npm run test:trends`, `node tests/e2e/trends-pages.mjs <url> <browser>`, screenshots `node tests/e2e/trends-shots.mjs <url> <out> [scale]`. Results: `docs/trends/phase-2/REPORT.md`.
- **Game and Trend Calls (Phase 3):** logic in `src/trends/game.ts` and `src/trends/calls.ts` (tests `tests/trends/game.test.ts`, `calls.test.ts`). Game page `src/pages/trends/game/[...x].astro` is built only when `TRENDS_GAME` is on in `site.config.mjs` (off by default; Aman decides) and there are 10+ fair pairs; Wikipedia in India only; best score in localStorage key `shongken-trends-game`, nothing else stored; share picture `src/trends/ui/share-score.ts`. Calls page `src/pages/trends/calls/[...x].astro` is built only when `data/trend-calls.json` has a call to show. The daily job judges calls (`beats`, `top`, `over`; `manual` waits for Aman) and writes `calls.json` on `trends-data`; decided results are never recomputed; calls about unsafe topics are withdrawn. Sample calls for tests only: `--calls FILE` on the job and `TRENDS_CALLS_FILE` for the build (never commit sample calls). Test: build with `TRENDS_GAME=true TRENDS_CALLS_FILE=…`, then `node tests/e2e/trends-game.mjs <url> <browser> [--shots DIR]`. Results: `docs/trends/phase-3/REPORT.md`.
- **Launch (Trends Phase 4, 31 Dec):** one switch in `site.config.mjs`: `SITE_TARGET` (`github` default, or `domain`) plus `DOMAIN`. `github` is always noindex with robots `Disallow: /`; `domain` sets `SITE_URL`, base `/`, indexing on and `CONTACT_EMAIL` hello@domain (Gmail until then). `build:cloudflare` = `fetch-trends-data.mjs` (copies latest.json and calls.json from `trends-data`) + `SITE_TARGET=domain`; it refuses to run without `DOMAIN`. Titles ≤ 60, descriptions ≤ 155 (`seo-audit.py`). Favicons: `node scripts/make-favicons.mjs` from `public/favicon.svg`; manifest `src/pages/site.webmanifest.ts`. `Shell` marks always-noindex pages with `data-always`. The build re-checks every trend with today's block and hide lists (`recheck` in `src/trends/site.ts`). Trends workflow pings `CF_DEPLOY_HOOK` (secret) after new data. Check: `python3 -I tests/launch-audit.py github` or `… domain https://x.com`. Launch list: `docs/launch/CHECKLIST.md`. Results: `docs/trends/phase-4/REPORT.md`.
- **After Phase 4 (Aman, 1 Jan 2027):** Cloudflare Web Analytics is approved on the .com (exception to hard rule 2): `CF_ANALYTICS` in `site.config.mjs` (on for `domain` unless `CF_ANALYTICS=false`) adds `static.cloudflareinsights.com` / `cloudflareinsights.com` to the CSP and a "Counting visits" section to Privacy. Privacy names YouTube's Terms and Google's Privacy Policy only when the data has a `yt-` list (`usesYouTube()`). The "Trends data" workflow on `main` runs the collector from the `trends` branch until `src/trends/calls.ts` exists on main (it was pushed to main with `[skip ci]`; nothing else on main changed). github.io redirect build: `scripts/make-redirect-site.mjs` → `dist-redirect/` (`npm run build:redirect`, needs `DOMAIN`), tested by `tests/e2e/redirect-site.mjs`; deploy only when Aman says so. `launch-audit.py` also fails if `/trends/game/` or `/trends/calls/` is built or linked while off.
- **Death check and categories (1 Jan 2027):** `src/trends/deaths.ts` asks en.wikipedia (50 titles a request) when each person (Wikidata Q5) was added to "YYYY deaths"; `judge()` leaves them out for `recentDeathDays` (60) as `deathCat`. No answer is a failed check, never "nobody died". `trend-hide.json` `_notes` explains each hidden Q number. Money keywords now cover payments, UPI, NPCI, banking and loans; Wikidata type Q650241 (financial institution) is Money. Religion (religious building, deity, text, religion, guru/saint/cleric/theologian/religious leader) and proposed laws are `listOnly` like politics; holidays, filmographies, writers and poets are Culture; astronauts are AI and tech. `places` (country Q6256, state Q7275, city Q515) win over every rule but adult content: category Other, `place: true` on the trend, allowed in highlights, left out of `gameItems` and withdrawn from calls; a test checks no country is ever a political party. Category and listOnly changes reach the live data at the next daily run (the build re-checks only block and hide lists). Private claude.ai preview of the Trends pages (links made relative, `_assets` renamed `assets`, since the artifact host reserves `_` names): https://claude.ai/artifact/59uES3o5cVCDFou5DXPdtS.
- **Homepage (brief Jan 2027):** `src/pages/index.astro` is tool-first (search, chips, 6 cards, exam chips, Trends strip, privacy, 5 questions). Its links come from `src/brand/home.ts`, which stops the build if a slug is not a real page. Search: index built from the tool, photo page and preset data in `src/brand/search-index.ts` (extra words in `WORDS`), inlined as JSON in the page; matching in `src/brand/search.ts` (no library; rare words weigh more). "What next?" (up to 3 links, replaces "Related tools"): rules in `src/brand/what-next.ts`, drawn by `src/brand/ui/WhatNext.astro` on tool, photo and trend pages; `#signature` on an exam page opens its signature (`photo-tool.ts`). Tests: `node --test tests/search.test.ts` (after a build), `node tests/e2e/home-search.mjs <url> <browser>`, `node tests/e2e/offline.mjs <url> <browser>` (the proof line; keep the line only while this passes). Results: `docs/homepage/REPORT.md`. Private claude.ai preview of the homepage, Questions and Trends pages (same method as the Trends preview; tool links go to the live github.io site): https://claude.ai/artifact/SUVGTEDZQrcpP9aAExyEsq.
- **Logo (Aman, 2 Jan 2027):** Aman's files in `public/brand/` (`shongken-logo.svg` colour, `shongken-logo-mono.svg` greys, kept unused for print or stamps). Never redraw, recolour or add effects. `src/brand/ui/LogoMark.astro` inlines it (`aria-hidden`, width and height set): header 24 px and footer 20 px, always next to the name "Shongken", 8 px gap; 404 at 48 px. Icons, `favicon.svg` and `brand/logo-512.png` (Organization JSON-LD) come from `node scripts/make-favicons.mjs`; share pictures carry it through `scripts/og-style.mjs` (re-run `make-og.mjs` and `make-photo-og.mjs` after a change). Results: `docs/logo/REPORT.md`.
- **Questions page (Aman, 2 Jan 2027):** `/questions/` (`src/pages/questions/index.astro`, groups from `src/brand/questions.ts`) shows every FAQ on the site: homepage and PDF tool FAQs live in `src/brand/faqs.ts` (the pages read them from there), photo FAQs in `src/photo/pages.ts`. A question with the same answer on several pages of one group is shown once under "Common questions". Trends pages have no FAQs, so there is no Trends group. The header's "Questions" always links there; it is in `INFO_PAGES` (footer, sitemap) and the search index. Homepage on phones: sections use half padding (`.home > .section/.band`), and under 480 px the search placeholder is "Try: SBI photo" (set by the page script; placeholders don't move the layout).
