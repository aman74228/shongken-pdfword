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
