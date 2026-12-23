# Shongken Photo: build brief

You are the designer, content writer, SEO lead and developer for a new part of the Shongken website. I am Aman, a UI/UX designer. I judge the design and results; you own the code. Explain technical choices in plain language.

## Start here

1. Work in the existing repo `aman74228/shongken-pdfword`. Create a new branch called `photo-tool`. **Do not touch `main`** until I say so: the PDF site is moving to the new .com domain between 7 and 10 January.
2. Read the existing `CLAUDE.md` and reuse the Shongken design system, components, layout, header, footer and config. This is the same website, not a new one.
3. Save this brief as `docs/photo-tool-brief.md`. Copy the **Rules** section below into `CLAUDE.md` under a heading "Photo tool rules", so every future session follows it.
4. Ask me up to 5 questions if anything blocks you, then do **Phase 0 only** and stop.

Work one phase at a time. After each phase: run checks, commit, push the branch, show me screenshots (desktop and phone), list what does not work yet, and wait for my go-ahead.

## What we are building

A free tool on shongken.com that prepares photos, signatures and other uploads for **exam forms, government forms, ID documents and visas**, so they are accepted the first time.

- Indian exams and documents come first. International exams and visa photos come second.
- Goal: search traffic, later ad income, and a portfolio piece.
- The site is global and in English. Hindi pages may come later.

## Rules (do not break these)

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

## What competitors do (researched 21 Dec 2026)

Browser-based exam tools already exist, so "private and free" alone is not enough. We must **match their features and beat them on accuracy, trust, design and speed.**

| Site | Strengths | Weaknesses we beat |
|---|---|---|
| examphototool.app | 50+ exam presets, compliance preview, PDF compressor, format converters, Hindi video | Charges ₹5 per download and ₹49 a week; free downloads have a watermark |
| snipply.online | Free, in-browser, photo + signature + thumb + declaration, ZIP download, safe KB handling (max at 1000 bytes, min at 1024), padding to reach a minimum KB, Hindi page, some US exams | Generic photo-editor brand; requirements shown without official source links |
| examphotoresizer.com | Many extras: DPI fixer, signature cleaner, Aadhaar front and back joiner, declaration maker, PDF tools | Crowded single page, emoji headings, calls itself "Official" |
| image.pi7.org | Strong brand recognition (people search "pi7 image resizer"), KB, pixel, cm and DPI resizing, passport photo maker | Uploads files to a server; generic, not exam-specific |
| passport photo makers (idphoto4you, cutout.pro, passportsizephoto.in) | Print sheets (4x6, A4), background removal | Ratings shown without proof, uploads, generic |

### Our features
**Must match:**
- Exam presets with exact pixels, KB range, format and DPI
- Photo, signature, left thumb impression and handwritten declaration
- Crop with a face and shoulder guide; rotate; straighten
- KB targeting that lands inside the range on the safe side (max counted as 1000 bytes per KB, min as 1024), with padding to reach a minimum KB, and a message when this was done
- Signature cleanup: shadows and paper colour removed, dark ink on white
- White background option (in-browser, permissively licensed model only)
- Name and date strip for exams that require it
- Custom mode: width, height (px, cm, mm or inches), DPI, KB range, format
- Download single files or all as a ZIP, named clearly (for example `neet-2027-photo.jpg`)
- Passport photo print sheet (4x6 inch and A4)

**Must beat:**
1. **Source on every preset:** "From the NEET 2026 information bulletin, page 12. Last checked 21 Dec 2026", with a link.
2. **Check my file:** upload a file you already made, and we show pass or fail against the exam's rules, for each rule.
3. **One flow for the whole form:** pick the exam once, then do photo, signature, thumb and declaration in sequence, and download one ZIP.
4. **Clear rejection reasons in plain English,** such as "Too big: 64 KB. Must be 20 to 50 KB."
5. Fast on cheap Android phones over slow 4G: the tool page works before any large model loads.
6. Links to Shongken PDF tools where forms need PDFs (compress PDF, JPG to PDF).

## Exam and document coverage

Research each from official sources (rule 11). If a source cannot be confirmed, leave the preset out and tell me.

**Wave 1 (India, highest demand):** NEET UG, JEE Main, SSC (CGL, CHSL, GD, MTS), India Post GDS, UPSC, IBPS, SBI, RRB (NTPC, Group D, ALP), CUET, GATE, PAN card (NSDL and UTIITSL), Indian passport
**Wave 2 (India, states):** Gujarat OJAS and GPSC, TNPSC Group 4, DSSSB, UPSSSC, other big state commissions, voter ID, NIOS
**Wave 3 (international):** IELTS, TOEFL, GRE, GMAT, SAT, US visa, UK visa, Schengen visa, Canada visa, OCI card

## Pages and keywords

Every page targets the search terms people use. Its title, H1, description, opening line, URL and FAQ come from these terms. Real questions people search become FAQ items.

| URL | Main keyword | Also covers |
|---|---|---|
| `/resize-image-in-kb/` | photo resize in kb | online photo resize in kb, image kb resizer, resize photo in kb, kb resize, jpg photo resize |
| `/resize-image-to-20kb/` | resize image to 20kb | resize image to 20kb jpg, photo resize in 20 kb, image compressor to 20kb |
| `/resize-image-to-50kb/` | resize image to 50kb | photo resize in 50 kb, resize image 20kb to 50kb, 50kb photo size |
| `/resize-image-to-100kb/` | resize image to 100kb | 100 kb photo size, resize image 20kb to 100kb |
| `/passport-size-photo/` | passport size photo maker | passport size photo, photo to passport size, passport size photo size in cm, create passport size photo online free |
| `/signature-resize/` | signature resize | resize signature in kb, signature resize online, signature resizer, 140 x 60 pixels signature resize |
| `/photo-and-signature-resize/` | photo and signature resize | photo and signature size, photo and signature merge, photo and signature resize online |
| `/exam-photo-resizer/` | exam photo resizer | hub page listing every exam |
| `/exam-photo-resizer/neet/` | neet photo size 2026 | photo for neet, neet postcard size photo, is postcard photo required in neet, neet passport size photo |
| `/exam-photo-resizer/jee-main/` | jee mains photo size | jee mains photo requirements |
| `/exam-photo-resizer/ssc/` | ssc photo resizer | ssc photo size, ssc signature size, ssc cgl photo, ssc gd photo, ssc chsl signature resize |
| `/exam-photo-resizer/gds/` | gds photo and signature size | gds signature resize to 20kb, india post gds photo size, post office photo and signature size |
| `/pan-card-photo-resize/` | pan card photo resize | nsdl pan photo resize, uti photo resize, pan card photo and signature size |
| `/check-photo-for-exam/` | check exam photo size | the "Check my file" tool |

Add one page per exam in the same pattern. Use the year in titles only when the rules are confirmed for that year.

### Each exam page contains
1. H1 using the main keyword, for example "NEET 2026 photo size and resizer"
2. The tool, preset to that exam, visible without scrolling on a phone
3. A requirements table: item, size, KB, format, other rules, source link, date checked
4. Step-by-step "How to" in 4 to 6 steps
5. Common rejection reasons for that exam
6. FAQ of 4 to 6 real questions
7. Links to related exams, the signature tool and Shongken PDF tools
8. Disclaimer (rule 5)

### Writing style
Plain English that a 17-year-old applicant or a parent understands. Short sentences. Numbers exact. No hype words. Answer the question in the first two lines; people are in a hurry.

### Technical SEO
Same standards as the PDF site: unique title and description, canonical URL, `WebApplication`, `HowTo`, `FAQPage` and `BreadcrumbList` structured data, no rating markup, sitemap, internal links, Lighthouse 95+ on mobile, under 100 KB of JavaScript before a photo is chosen.

## Data file

Requirements live in one typed file, for example `src/data/photo-specs.ts`, one entry per exam and upload type, with: id, display name, upload type, width and height (with unit), DPI, min and max KB, formats, background, extra rules (name and date strip, face coverage), source URL, document name, page, quoted wording, notice year, date checked. Pages and the tool both read from this file. Add a test that fails if any entry lacks a source or a check date.

## Quality checks

- Unit tests: every preset's output meets its own spec (pixels, KB, format, DPI) for a range of input photos, including very large phone photos, small photos, PNG, HEIC where the browser supports it, and rotated EXIF.
- Playwright tests on the main flows in Chromium, Firefox and WebKit, including a phone viewport.
- The network log shows no image data leaving the browser.
- WCAG 2.2 AA, keyboard use, screen reader announcements of pass and fail.
- Test on a low-end Android phone on the live preview link.

## Phases

- **Phase 0, research:** collect official requirements for Wave 1 into the data file with sources. Give me a table of what you found, what you could not confirm, and any notice that is not yet out for 2027. No design work.
- **Phase 1, core tool:** custom mode, KB targeting, crop guide, signature cleanup, check my file, ZIP download.
- **Phase 2, pages:** resize in KB pages, passport size photo, signature, photo and signature, exam hub, Wave 1 exam pages, all text written.
- **Phase 3, extras:** white background, print sheet, thumb and declaration, name and date strip.
- **Phase 4:** Wave 2 and Wave 3.
- **Phase 5:** full checks, then a checklist for merging into `main` after the domain move.

Begin with Phase 0.
