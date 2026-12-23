# Photo tool, Phase 4: Wave 2 and Wave 3 presets

Branch `photo-tool`. Checked 22 Dec 2026.

## What shipped

**UK visa photo**: new page `/uk-visa-photo/`, preset `uk-visa-photo`.

| Rule (GOV.UK, "Take a photo of your face for a visa application or permission", Feb 2026) | What the tool does |
|---|---|
| At least 600 × 750 pixels, upright | Makes 900 × 1125 pixels (our choice: 1.5 × the minimum, same shape) |
| At least 50KB, no more than 6MB, JPG | Aims inside 50 to 6000 KB |
| Plain light-coloured background | Says so; no white-background edit |
| Not altered by software, not mirrored | Only crops and sizes. White background is switched off on this page, like the Indian passport |

Also: footer link, sitemap entry, share picture, and a test that the made file is an upright JPG of at least 600 × 750 and 50 KB to 6 MB.

Screens: `screens/d-uk-visa.png`, `screens/d-uk-visa-rules.png`, `screens/phone-uk-visa.png`.

## What did not ship, and why

Rule 12: no official source, no preset. Results with the newly allowed hosts:

| Preset | Site | What happened | What you can do |
|---|---|---|---|
| US visa | travel.state.gov | Cloudflare check page ("Attention Required"). We do not get around checks (rule 15). | Save the "Photo requirements" page as PDF into `docs/photo-tool/sources/` |
| Canada visa | www.canada.ca | Server closes the connection | Save the "Visa application photograph specifications" page |
| OCI card | ociservices.gov.in | "The specified URL is inaccessible at this time" | Save the photo and signature specifications page |
| Gujarat OJAS, GPSC | ojas.gujarat.gov.in, gpsc.gujarat.gov.in | Connection reset | Download the upload instructions or latest advertisement |
| TNPSC Group 4 | tnpsc.gov.in | Connection reset | Download the Group 4 notification |
| UPSSSC | upsssc.gov.in | Connection reset | Download the latest PET notice |
| DSSSB | dsssb.delhi.gov.in | Home page opens, then "upstream request failed" / 403 | Download the latest advertisement |
| NIOS | sdmis.nios.ac.in | Read "Academic Prospectus 2026-27" (page 25): it asks only for a "Recent Passport size colour Photograph" and a signature, with no pixel or KB limits | Nothing to do: there are no numbers to preset. Users can pick Custom size |
| Voter ID (Form 6) | voters.eci.gov.in, www.eci.gov.in | Both open now, but the photo rules appear only inside Form 6, after login (we do not log in) | Copy the photo rules shown in Form 6 into a note |
| IELTS, TOEFL, GRE, GMAT, SAT | test owners' sites | Not allowed in this environment | Save each test's photo/ID page |
| Schengen | each embassy | Rules differ by country | Tell me which countries matter most |

You allowed the ECI and NIOS file hosts; both were read, and neither has public numbers. Sites that reset or block us need you to download the files.

## Checks

| Check | Result |
|---|---|
| `npm run test:specs`, `npm run test:photo` | 76 and 102 pass |
| `astro check` | 0 errors |
| `photo-pages.mjs` | all pass: Chromium, Firefox, WebKit (now 19 pages) |
| `photo-extras.mjs` | all pass: Chromium (with a real photo), Firefox, WebKit; UK file 900 × 1125 JPG |
| `photo-a11y.mjs` | all pass (Chromium) |
| SEO audit | 35 pages, 0 problems |
| Network | no requests leave the site |

## Decisions Claude took

1. UK output size 900 × 1125: above the minimum with room for a sharp face, far under the 6 MB limit.
2. White background off for the UK visa, because the guidance says the photo must not be altered.
3. The UK "6MB" limit is stored as 6000 KB; the spec test now accepts MB limits and "KB" in capitals.
4. The page says it is for visas only, not UK passports.

## What does not work yet

- Everything in the "did not ship" table.
- The UK page has not been checked by Lighthouse (same template as the 18 pages that score 100).

## Round 2 (22 Dec 2026, from the notices Aman downloaded)

Files are in `docs/photo-tool/sources/` (gitignored).

### Shipped

| Page | Preset | Source and rules |
|---|---|---|
| `/exam-photo-resizer/tnpsc-group-4/` | Photo 130 × 170 px, 20–50 KB, 200 DPI, **name and date strip in the bottom 55 px**, saved as `Photograph.jpg`. Signature 230 × 75 px, 10–20 KB, 200 DPI, `Signature.jpg` | Notification No. 11/2026, dated 06.10.2026, pages 23–24 |
| `/exam-photo-resizer/gujarat-ojas/` | Photo 3.6 × 5 cm, signature 7.5 × 2.5 cm, both 10–15 KB, JPG | OJAS "Important Instructions for Uploading Photo and Signature" page (your notes) |
| `/us-visa-photo/` | Square 600 × 600 (our choice; range 600–1200), JPEG, 53–240 KB | State Dept "Digital Image Requirements" and "Photo Requirements" (your notes). The 53 KB floor comes from their 20:1 compression limit |
| `/sat-photo-requirements/` | No size preset. A checklist from College Board, and the tool simply crops and saves a JPG | College Board "SAT Photo Requirements" (your notes) |

### Flags: where sources disagree (newest notice used)

1. **TNPSC Group 4 vs Departmental Examinations.** The Departmental notice (Dec 2026) says 125 × 165 px, 30–40 kb photo and 80 × 125 px, 20–30 kb signature. It is for government staff, not Group 4. The Group 4 notice 11/2026 says 130 × 170 px, 20–50 KB and 230 × 75 px, 10–20 KB. We follow 11/2026, and the page explains the difference.
2. **TNPSC inside 11/2026 itself.** It gives centimetres, pixels and 200 DPI that do not match (3.5 cm at 200 DPI is about 276 px, not 130). We make the pixels it writes and mark the file 200 DPI. The preset is marked "conflict" and the page says so.
3. **TNPSC closing date.** The PDF says the last date was **05.11.2026**. Your note says the notifications page shows 06.01.2027 (probably an addendum, 11A or 11C, which I did not receive). The page shows no closing date, so this does not affect it, but please check which is right.
4. **DSSSB.** Advertisement 06/2026 has no photo pixel or KB size: only "recent and clear colour photograph … plain white or off-white" background. Its only numbers are for the ID proof scan (15–60 KB). **No DSSSB preset**: older documents with 25 KB or 50–300 KB were not used.
5. **GPSC.** `GPSC_HowToApply.pdf` was not in the upload, and gpsc-ojas.gujarat.gov.in is not allowed here. Not shipped; the OJAS page tells people GPSC may differ. I asked for that host to be allowed.

### Engine changes

- A notice can set its own strip height (`stripShare`) and file name (`fileName`). The face guide sits above the strip line, and the strip is ticked by default when the notice asks for it.
- Presets with a printed size but no pixels or DPI (OJAS) may now shrink to 150 DPI to meet a tight KB range. The DPI shrinks too, so the file still prints at 5 × 3.6 cm. A very busy photo now lands at 14.6 KB instead of failing at 23 KB.
- US visa: a smallest file size from the compression ratio (`compressionMax`).

### Checks

| Check | Result |
|---|---|
| `npm run test:specs`, `npm run test:photo` | 91 and 119 pass |
| `astro check` | 0 errors |
| `photo-phase4.mjs` (new: real files for every new preset, sizes, KB, DPI, file names, strip position) | all pass: Chromium, Firefox, WebKit |
| `photo-pages.mjs`, `photo-tool.mjs`, `photo-extras.mjs`, `photo-a11y.mjs` | all pass: Chromium, Firefox, WebKit; `photo-tool` also on phone |
| SEO audit | 39 pages, 0 problems |
| Network | no requests leave the site |

Screens: `d-tnpsc.png`, `d-tnpsc-strip.png`, `phone-tnpsc.png`, `phone-ojas.png`, `phone-us-visa.png`, `d-sat-checklist.png`.

### Still not done

- GPSC (file or host needed), DSSSB (no sizes in the notice), UPSSSC (no open notice), Canada, OCI, voter ID, IELTS, TOEFL, GRE, GMAT, Schengen.
- Lighthouse not re-run on the five new pages (same template as pages scoring 100).
- The TNPSC photo should come from a studio, as the notice says. The tool sizes it and adds the strip; it does not replace the studio photo.

## Round 3 (22 Dec 2026)

### GPSC shipped

`/exam-photo-resizer/gpsc/`, from GPSC-OJAS "Instructions and process for how to apply" (`HowToApply.pdf`, page 11): photo 5 × 3.6 cm, signature 2.5 × 7.5 cm, "file size must be 15 KB".

Flags:
- "Must be 15 KB" with no minimum: we read it as **up to 15 KB** (an exact 15 KB file is not practical). The page explains this.
- The guide is undated; its screenshots show a 2017-18 advertisement.
- It names no file type. We make a JPG, as OJAS asks.
- Same centimetres as OJAS, but OJAS asks for 10–15 KB. Each page points to the other.

### TNPSC addenda

11A and 11C read: no change to dates or photo rules. Applications closed on 05.11.2026. The page stays live with no closing date, for the next Group 4 notice.

### Fixes

- **US visa 53 KB floor** is now labelled "Our choice" and only **warns** in Check my file. The summary shows the State Department's own limit, "up to 240 KB". Over 240 KB still fails.
- **Printed-size presets (OJAS, GPSC)** never shrink below **200 pixels wide**, and Check my file warns under 200.
- WebKit test: the screen-reader check now waits for the announcement instead of racing it.

### Lighthouse, mobile, Cloudflare build with indexing on

| Page | Perf | A11y | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| uk-visa-photo | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| us-visa-photo | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| sat-photo-requirements | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| tnpsc-group-4 | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| gujarat-ojas | 100 | 100 | 100 | 100 | 1.1 s | 0 |
| gpsc | 100 | 100 | 100 | 100 | 1.1 s | 0 |

### Checks

Specs 97 pass, unit 127 pass, `astro check` 0 errors, SEO audit 40 pages 0 problems. `photo-phase4`, `photo-pages`, `photo-tool`, `photo-extras` and `photo-a11y` all pass in Chromium, Firefox and WebKit, plus phone. No requests leave the site.

### Still not done

DSSSB (no sizes in 06/2026), UPSSSC (no open notice), Canada, OCI, voter ID, IELTS, TOEFL, GRE, GMAT, Schengen.

