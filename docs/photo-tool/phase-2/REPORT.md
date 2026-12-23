# Photo tool, Phase 2: pages

Branch `photo-tool`. Built while Aman was away, with decisions taken by Claude (listed below).

## What was built

18 pages, all from one file (`src/photo/pages.ts`) and one layout (`src/photo/components/PhotoPage.astro`):

| Page | Tool starts on |
|---|---|
| `/exam-photo-resizer/` (hub, lists every exam) | NEET, any exam selectable |
| `/exam-photo-resizer/neet/`, `jee-main/`, `cuet/`, `gate/`, `ssc/`, `gds/`, `sbi-clerk/`, `ibps-clerk/` | that exam only |
| `/passport-size-photo/` | Indian passport (digital 630 × 810 px, or print 3.5 × 4.5 cm) |
| `/pan-card-photo-resize/` | PAN print photo |
| `/resize-image-in-kb/`, `/resize-image-to-20kb/`, `-50kb/`, `-100kb/` | Custom size, keeps the picture's shape, max KB set |
| `/signature-resize/` | Custom signature, 140 × 60 px, 10 to 20 KB |
| `/photo-and-signature-resize/` | NEET, any exam selectable |
| `/check-photo-for-exam/` | Check my file |

Each exam page has: H1 with the main keyword, the tool (visible without scrolling at 390 × 844 and 1440 × 900), a requirements table built from the data file (item, size, KB, format, other rules, source link and page, date checked), the "Based on the 2026 notice" line where needed, a 5-step how-to, rejection reasons, 4 to 6 questions, related links (other exams, signature tool, JPG to PDF and Merge PDF), and the disclaimer.

**Every number in the page text comes from `photo-specs.ts` through helper functions**, so the words and the tool cannot disagree. Rejection reasons and answers use only what the notices say.

Structured data on every page: WebApplication, HowTo, FAQPage, BreadcrumbList. No rating markup.

## Shared changes (approved)

- Header says "Shongken" on every page (PDF pages too).
- Footer has a new "Photo and signature" column (five links) on every page.
- The sitemap lists all 18 photo pages.
- The `/photo-tool/` review page is gone; tests use the hub.

## Decisions Claude took

1. **SSC page is signature only**, using the CGL 2025 notice (Aman's earlier choice). The page says CHSL, GD and MTS notices are not checked yet.
2. **No UPSC or RRB page.** The hub says why and points to Custom size.
3. **PAN page is the print photo only.** The online pixel and KB limits are not on a public page; the page says so.
4. **KB pages keep the picture's shape** and may shrink it to a 200-pixel long edge before giving up (found in testing: a very busy 3000 × 2000 picture could not reach 20 KB at 400 pixels in Firefox).
5. **"Photo and signature merge"** (in the keyword list) is answered honestly: the exams here want two files, so we make two.
6. On phones, the breadcrumb is hidden and the opening paragraph moves below the tool, so the tool stays above the fold. The breadcrumb stays in the structured data.
7. Year in titles only where confirmed: NEET 2026, CUET 2026, JEE Main 2027, GATE 2027, SBI Clerk 2026, IBPS Clerk 2026. SSC, GDS, passport and PAN have no year.

## Checks

| Check | Result |
|---|---|
| Unit tests (`npm run test:photo`) | 97 pass (new: keep-shape custom plan; every page uses real presets, 4–6 steps and questions, unique titles, descriptions ≤ 160) |
| Spec sources (`npm run test:specs`) | pass |
| `astro check` | 0 errors |
| Pages test (`node tests/e2e/photo-pages.mjs`) | all pass in Chromium, Firefox, WebKit: fold at 390 × 844 and 1440 × 900 on all 18 pages, one H1, canonical, structured data, disclaimer, no "guaranteed"/"official tool" wording, right preset, real 20/50/100 KB files under the limit with the shape kept |
| Tool test (`photo-tool.mjs`) | all pass in Chromium, Firefox, WebKit and phone |
| Accessibility (`photo-a11y.mjs`, axe WCAG 2.2 AA) | all pass in 3 browsers, now also on 10 of the new pages with every question opened |
| SEO audit | 34 pages, 0 problems |
| JavaScript before a photo is chosen | 37.5 KB (14 KB gzipped), budget 100 KB |
| Network | no request leaves the site |

Screens: `docs/photo-tool/phase-2/screens/` (`d-` desktop full page, `phone-` first screen at 390 × 844).

## What does not work yet

- No share pictures (Open Graph) for the photo pages: they use the default picture.
- Lighthouse not run (no Chrome DevTools runner here); the PDF pages' method will be reused in Phase 5.
- SSC CHSL, GD and MTS, UPSC, RRB and PAN online limits are not covered (sources not readable from here).
- Not tested on a real low-end Android phone (Aman's test).
