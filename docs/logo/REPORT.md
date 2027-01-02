# Shongken logo: report

Brief: `shongken-logo-prompt.md` (Aman, 2 Jan 2027). Branch `trends`. Checked 2 January 2027.

## What changed

- **Files:** `public/brand/shongken-logo.svg` and `shongken-logo-mono.svg` are copied byte for byte from Aman's files (the mono file is unused, as asked).
- **Icons:** `node scripts/make-favicons.mjs` makes these from the colour SVG:
  - `favicon.svg` (the SVG itself)
  - `favicon.ico` (16, 32 and 48 px, transparent)
  - `apple-touch-icon.png` (180 px, white, 18% padding)
  - `icon-192.png` and `icon-512.png`, same look
  - `icon-maskable-512.png` (logo in the middle 60%)
  - `brand/logo-512.png`
- **Manifest:** adds the maskable icon and the SVG. The S in Inter is gone everywhere.
- **Header and footer:**
  - The mark is 24 px tall in the header and 20 px in the footer, always next to "Shongken".
  - Both sit 8 px apart and are centred (measured: 8 px gap, same middle).
  - Mark and name are one link to the homepage.
  - The SVG is inlined with width and height set, and `aria-hidden="true"`, so screen readers read the name once.
- **404 page:** the mark at 48 px above the message.
- **Share pictures:** the colour logo is top-left, next to the name, on all 34 pictures (redrawn).
- **Organization JSON-LD:** `logo` is the domain's `brand/logo-512.png` (checked: `https://example.com/brand/logo-512.png` on the .com build).

## Favicon in real Chrome tabs

Real Chromium windows (not headless), light and dark tab themes, two tabs each:

- `tabs-16px.png`: a 1× screen, where the icon is 16 px. Enlarged 4× so it can be judged.
- `tabs-32px.png`: a 2× screen, where the icon is 32 px.
- `favicon-zoom.png`: the 16 px icon pixel by pixel (light, dark) and the 32 px icon.

**At 16 px the notches stay visible but soft.** The S shape reads clearly in both themes. The two small 12 px steps (top right, lower left) become a blend of one or two pixels rather than a sharp corner. In the dark theme the white gaps are transparent, so they show the dark tab colour; the S still reads, with less contrast in the lightest purple. At 32 px every notch is crisp. I changed nothing. A hand-tuned 16 px version (notches snapped to whole pixels) is possible if you want it, but it would alter your shapes, so it's your call.

## Checks

| Check | Result |
|---|---|
| Lighthouse, phone settings, .com build (wrangler) | 100 in all categories on home and Word to PDF; CLS 0; LCP 1.08 s and 1.14 s |
| launch-audit (github and domain) and seo-audit | 180 pages, 0 problems; launch-audit now also requires the maskable icon and `logo-512.png` |
| All existing suites | All pass, 31 in total. `ui-system` flagged the 3 header screenshots, as expected (the logo moves the menu 28 px); I checked them and updated those baselines. |

## Screenshots

`header-1440.png`, `header-375.png`, `footer-1440.png`, `404-1440.png`, `tabs-16px.png`, `tabs-32px.png`, `favicon-zoom.png`.
