# Photo tool, Phase 1: report

Checked 21 Dec 2026. Review page (not linked, `noindex`): `/photo-tool/`.

## What Phase 1 adds

- **Make my file:** pick the exam and the upload, choose a picture, fit it to the guide (drag, pinch, zoom, turn, straighten), download.
  - The file lands inside the notice's KB range on the safe side: the top counts 1 KB as 1000 bytes and the bottom as 1024.
  - When a file is too small, we add empty space inside it and say so.
- **Signature clean-up:** removes shadows and paper colour and leaves the ink. It is also used for thumb impressions and declarations.
- **Check my file:** reads a finished file and explains each rule in plain words, e.g. "Too big: 64 KB. Must be 20 to 50 KB."
- **Custom size:** width, height, unit, DPI, KB range, format.
- **My set and ZIP:** add each file and download them all as one ZIP. "Next for <exam>" offers the next upload.
- **Every preset shows its source:** document, page, check date, an "Our choice" tag where the notice is silent, and the exact quotes. Both NEET fingerprint quotes are shown open, as asked.

## New presets from the notices Aman downloaded

| Exam | Uploads | Source |
|---|---|---|
| SBI Clerk (Junior Associates) 2026 | photo, signature, left thumb, declaration | “photo_upload_guide.pdf” (Annexure-II), linked from sbi.co.in/web/careers |
| IBPS Clerk (CRP CSA-XVI) | photo, signature, left thumb, declaration | Notification, Annexure IV, pages 52–54 |
| SSC CGL | signature only | CGL 2025 notice, pages 13, 14, 57 |
| India Post GDS | photo, signature | indiapostgdsonline.gov.in Registration Instructions. I re-read this page myself; the wording matches Aman's notes. |

**Not added**, because no sizes were in the sources we could read (rule 12):

- **UPSC CSE 2026:** the notice (pages 2, 17, 18) only says to follow "Instructions and FAQs > Photos and Signature" on upsconline.nic.in, which needs a login. The notice does say to sign **three times, one below the other**, on white paper in black ink.
- **RRB NTPC (CEN 07/2026):** the FAQ (questions 76 and 77) only points to paras 14.4 and 14.5.1 of the main notice. The RRB regional sites reset our connection. The FAQ for CEN 07/2026 also cites "CEN No. 06/2026", which looks like a mistake in the FAQ.
- **PAN online upload:** still only visible inside the application form.

## Differences between exams (flagged)

1. **SSC contradicts itself.** The signature is "about 6.0 cm x 2.0 cm" on pages 14 and 37, but "about 4.0 cm x 2.0 cm" on page 57. We use 6 × 2 cm and mark the preset as a conflict, with every quote shown.
2. **SSC has no photo file.** The photo is captured live in the form. Our file is only the signature.
3. **SSC is the 2025 notice.** The 2026 notice was not found. The page says so.
4. **SBI and IBPS** use the same numbers, but their declaration text differs:
   - SBI adds "Date of Birth ___" and the sentence "The signature, photograph and left thumb impression is of mine".
   - Each preset shows its own text.
5. **SBI/IBPS photo shape does not match its own heading.** The heading is "4.5 cm × 3.5 cm" (a 3.5 : 4.5 passport shape), but the preferred pixels are 200 × 230, which is a squarer shape. We follow the pixels.
6. **"Preferred" sizes.** SBI and IBPS call their pixel sizes and the 200 DPI "preferred", not required. We make exactly that size. Check my file only **warns** if a file differs.
7. **KB ranges differ a lot:**

   | Exam | Photo | Signature |
   |---|---|---|
   | NEET, JEE | 10–200 KB | 10–100 KB |
   | CUET | 10–200 KB | 10–50 KB |
   | SBI, IBPS | 20–50 KB | 10–20 KB |
   | SSC | none (live photo) | 10–20 KB |
   | GDS | up to 50 KB | up to 20 KB |
   | GATE | 5–600 KB | 3–300 KB |

8. **GDS gives only a top limit.** There is no minimum and no pixel size, so we add no padding and the pixel size is labelled "our choice". Other websites rank for GDS with higher ranges (30–100 KB photo). The official portal says "not exceeding 50kb" and "not exceeding 20kb", and we follow the portal.
9. **Signature shapes:**

   | Exam | Signature size | Shape |
   |---|---|---|
   | SBI/IBPS | 140 × 60 px | 2.3 : 1 |
   | SSC | 6 × 2 cm (or 4 × 2 cm) | 3 : 1 (or 2 : 1) |
   | GATE | 580 × 178 px | about 3.25 : 1 |
   | NTA | no size given; we use 600 × 200 px | 3 : 1 |

10. **Backgrounds:**
    - NEET and passport: white.
    - SBI and IBPS: "light-coloured, preferably white".
    - SSC (live photo): "plain background".
11. **Source link for SBI.** We link https://sbi.co.in/web/careers and name the PDF (“photo_upload_guide.pdf”), as Aman asked. That address now redirects to sbi.bank.in/web/careers. The guide itself does not name the exam; we know it is SBI JA 2026 from the portal path `sbijajul26`.

## Checks

| Check | Result |
|---|---|
| Source rules (`npm run test:specs`) | pass |
| Engine unit tests (`node --test tests/photo/*.test.ts`), 94 tests | pass |
| `astro check` | 0 errors |
| Browser test, every preset × 4 inputs (`tests/e2e/photo-tool.mjs`) | pass in Chromium, Firefox and WebKit, and on a Pixel 7 viewport |
| No request leaves the site, no POST, nothing in browser storage | pass in all of the above |
| JavaScript before a photo is chosen | about 13 KB gzipped for the tool (budget 100 KB) |

Screenshots: `screens/` (desktop 1440 × 900 and phone 390 × 844).

## Fixes after Aman's review (21 Dec 2026)

1. **Fix this file:** when Check my file finds a problem, one tap opens the same file in Make my file with the same exam and upload.
2. **Pixels and shape:** Check my file always shows the pixel size. It warns when the shape is clearly wrong: a tall picture for a wide upload (or the other way round), or a shape more than 25% away from the size we make.
3. **Rules card collapsed** to the summary line plus “Details and sources”, at every width. A short conflict line in normal weight stays visible.
   - The upload area is fully visible without scrolling at 390 × 844 and 1440 × 900, for every exam. The browser test checks this.
   - On phones, chips are tighter and the drop area is shorter. “Fingers and thumbs” is now “Fingerprints”.
4. **Your files** are grouped by exam, with the selected exam first. Each group has its own ZIP.
5. **Main Shongken header, nav and footer**, the same as the PDF pages (“Shongken PDF”, Home, All tools).
6. **SBI source:** see point 11 above.

Screenshots of the fixes: `fixes/`.

## What does not work yet

- HEIC from iPhones is untested: there is no test file. Safari opens it; other browsers show a message.
- Brightness and contrast controls are not built (planned for Phase 3 with white background).
- "Next upload" is a simple link, not a full guided form flow.
- UPSC, RRB and PAN online presets are missing (see above).
- Not yet tested on a real low-end Android phone.
- `/photo-tool/` is a temporary review page. The real pages come in Phase 2.
