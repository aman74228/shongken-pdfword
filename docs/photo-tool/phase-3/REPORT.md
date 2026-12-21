# Photo tool, Phase 3: extras

Branch `photo-tool`. Built while Aman was away; decisions listed below.

## What was built

| Extra | Where | How |
|---|---|---|
| **White background** | Editor, for upload photos and printed photos | MediaPipe selfie segmenter (Apache-2.0) finds the person; everything else becomes white. The person's pixels are copied unchanged. Off by default. The box says it downloads about 4 MB the first time. The result says "The background was made white on your device." |
| **Print sheet** | Result, for printed photos (passport paper form, PAN) | "4 × 6 inch sheet (6 photos)" and "A4 sheet (28 photos)". JPG at 300 DPI, centred, thin grey cut lines. Tells you to print at 100%. |
| **Name and date strip** | Editor, Custom size photos (and any preset whose notice asks for it; none of today's presets do) | White band, bottom 20% of the photo, your name and the date as dd/mm/yyyy. Never stored; cleared by Start again and when you leave. |
| Left thumb and declaration | Done in Phase 1 (SBI, IBPS) | — |

## Decisions Claude took

1. **Model choice:** MediaPipe Tasks Vision 1.5.0 + `selfie_segmenter.tflite` (249 KB). Both Apache-2.0 (the model card says so; link on `/licenses/`). `@imgly/background-removal` stays out (AGPL). The model file is committed in `src/photo/models/`; the WebAssembly (13.8 MB, 3.8 MB gzipped) is copied from npm at build time into `public/photo-engine/` (under Cloudflare's 25 MiB limit).
2. **Face safety (rule 7):** the mask is tidied so unsure patches inside or along the person stay as the person (hole fill plus a small "closing"), so the face is never lightened. Only the background changes.
3. **No white background on the Indian passport.** Its guideline says "Photos should be unaltered by computer software."
4. **Not offered for signatures, thumbs or declarations** (they already have the paper clean-up).
5. **Name and date strip only in Custom size**, because none of the Wave 1 notices ask for one. A preset gets it automatically when its data says `nameDateStrip: true`.
6. **Print sheets only for printed photo presets** (passport paper form, PAN), not for upload photos or the NEET postcard (already 4 × 6 inch).
7. White background needs WebAssembly SIMD and WebGL: Chrome 91+, Safari 16.4+, recent Firefox. Older browsers get "Your browser could not run the background tool. Try another browser, or take the photo against a plain white wall." Offline gets its own message.

## Checks

| Check | Result |
|---|---|
| Unit tests | 99 pass (new: sheet layout fits 6 on 4 × 6 and 28 on A4, inside the paper, 413 × 531 px per photo; strip text) |
| `photo-extras.mjs` (new) | Chromium and WebKit: all pass, including a real portrait (a public-domain painting of Mozart from MediaPipe's own test files, used locally, not committed): corner pure white, result note shown. Firefox: all pass except the background result is skipped, because the headless Firefox here has no WebGL (the tool shows the "could not run" message, as designed). |
| `photo-tool.mjs` | all pass in Chromium, Firefox, WebKit and phone |
| `photo-pages.mjs`, accessibility (now also strip fields and print sheet), SEO audit | all pass, 0 problems |
| Network | nothing leaves the site; the model is served from our own folder |

Screens: `docs/photo-tool/phase-3/screens/` (strip, print sheet offer, white background option, a sample 4 × 6 sheet).

## What does not work yet

- White background not checked in a real Firefox, and not on a low-end Android phone (speed and memory). In Chromium it takes about 0.5 s on a 1000-pixel photo.
- Hair edges against a dark background can look rough; the tool tells people to check the edges.
- The sheet is a JPG. A PDF sheet could come later if photo labs ask for it.
