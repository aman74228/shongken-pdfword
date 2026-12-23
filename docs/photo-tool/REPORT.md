# Shongken Photo: summary of Phases 2–5

Plain-English wrap-up for Aman. Branch `photo-tool` (not merged into `main`).

## What is built

- **18 pages**: an exam hub, NEET, JEE Main, CUET, GATE, SSC (signature), GDS, SBI Clerk, IBPS Clerk, passport photo, PAN photo, resize to any KB, 20 / 50 / 100 KB, signature, photo and signature, and "Check my photo".
- Every page has the tool at the top, a table of rules with the official source, page and check date, how-to steps, common reasons for rejection, 4–6 questions and the "Shongken is independent…" line.
- **Extras**: white background (on your device, face untouched, not for the passport), 4 × 6 inch and A4 print sheets for paper photos, and a name-and-date strip for Custom size.
- Share pictures for every page; footer column "Photo and signature"; sitemap entries.

## Decisions Claude took

1. Pages take every number from the data file; nothing is typed by hand.
2. No white background on the Indian passport (its guideline says photos must be unaltered).
3. Name-and-date strip only in Custom size, because no current notice asks for one.
4. Print sheets only for paper photos (passport, PAN).
5. White background uses MediaPipe (Apache-2.0), not the AGPL library.
6. Rejection reasons list only what the notices say; unsourced ones were removed.
7. Phase 4: only the UK visa preset shipped. The other Wave 2 and Wave 3 sites block us or need login, so those presets wait (rule 12). See `phase-4/REPORT.md`.

## Results

All tests pass in Chromium, Firefox and WebKit. Lighthouse mobile 100 in all four scores on all 18 pages. No file leaves the device. Details: `phase-2/`, `phase-3/` and `phase-5/REPORT.md`.

## What does not work yet

- Wave 2 and Wave 3 presets other than UK visa (sites block us; list in `phase-4/REPORT.md`).
- White background untested in real Firefox and on low-end Android.
- No real-phone or photo-lab print test yet.
- No UPSC or RRB page.

## Next

After the domain move, follow `phase-5/CHECKLIST.md` to merge into `main`.
