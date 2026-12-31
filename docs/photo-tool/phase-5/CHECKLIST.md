# Merging `photo-tool` into `main`

Do this only after the PDF site is live on shongken.com (Cloudflare Pages, 7–10 January) and stable for a few days. **Not merged yet.**

Today: `photo-tool` is 13 commits ahead of `main`. `main` has no commits since the branch started, so the merge should have no conflicts. Re-check this before merging.

## 1. Before merging

- [ ] The PDF site works on `https://shongken.com`: home, Word to PDF, PDF to Word, one page tool.
- [ ] **GitHub Pages deploy is switched off or replaced.** `.github/workflows/deploy.yml` deploys every push to `main` to `aman74228.github.io/shongken-pdfword/`. Once that address shows redirect pages (PDF move, step 6), a merge would rebuild the old copy over them. Before merging, do one of these:
  - delete `deploy.yml`, if Cloudflare Pages builds from `main` itself, or
  - change it to publish only the redirect pages.
- [ ] Cloudflare Pages build settings for `main`: build command `npm run build:cloudflare`, env `DOMAIN=https://shongken.com`, output `dist`. `build:cloudflare` sets `SITE_TARGET=domain`, which gives base `/` and indexing on.
- [ ] Re-check the notices. Update `src/data/photo-specs.ts`, its quotes and check dates, then run `npm run test:specs`.
  - New bulletins: NEET UG 2027, JEE Main 2027, CUET 2027, SSC 2026–27, IBPS and SBI 2026.
  - TNPSC Group 4: notice 11/2026 is closed (last date 05.11.2026). The page shows no date. Update it when the next Group 4 notice is out.
  - US visa and UK visa pages: re-read both government pages.

## 2. Merge

```bash
git checkout photo-tool && git fetch origin main && git merge origin/main
```

- [ ] If there are conflicts, keep both sides. They would come from PDF-side changes made after 22 Dec in: `src/pdf/nav.ts`, `src/pages/sitemap.xml.ts`, `src/pdf/licenses.ts`, `scripts/prepare-engines.mjs`, `scripts/write-headers.mjs`, `src/layouts/Base.astro`, `.gitignore`, `package.json`, `package-lock.json` and `CLAUDE.md`.

```bash
npm ci && npm run build
```

## 3. Checks (all must pass)

```bash
npm run test:photo && npm run test:specs && npx astro check
```
```bash
python3 tests/seo-audit.py && python3 -I tests/photo-site-audit.py
```
```bash
npx astro preview --port 4321
```

Then, for each of `chromium`, `firefox` and `webkit`:

```bash
node tests/e2e/photo-all-presets.mjs http://localhost:4321/shongken-pdfword/ chromium
```
```bash
node tests/e2e/photo-pages.mjs http://localhost:4321/shongken-pdfword/ chromium
```
```bash
node tests/e2e/photo-tool.mjs http://localhost:4321/shongken-pdfword/ chromium
```
```bash
node tests/e2e/photo-extras.mjs http://localhost:4321/shongken-pdfword/ chromium
```
```bash
node tests/e2e/photo-phase4.mjs http://localhost:4321/shongken-pdfword/ chromium
```
```bash
node tests/e2e/photo-a11y.mjs http://localhost:4321/shongken-pdfword/ chromium
```

Plus the phone run and the PDF site checks:

```bash
node tests/e2e/photo-tool.mjs http://localhost:4321/shongken-pdfword/ chromium --phone
```
```bash
node tests/e2e/a11y.mjs http://localhost:4321/shongken-pdfword/ chromium && node tests/e2e/phones.mjs http://localhost:4321/shongken-pdfword/ && node tests/e2e/page-tools.mjs http://localhost:4321/shongken-pdfword/ chromium
```

## 4. The Cloudflare build (indexing on)

```bash
DOMAIN=https://shongken.com npm run build:cloudflare
```
```bash
python3 -I tests/photo-site-audit.py dist / https://shongken.com && python3 tests/seo-audit.py dist /
```
```bash
npx wrangler pages dev dist --port 8788
```

- [ ] Run `photo-extras.mjs` and `photo-all-presets.mjs` against `http://localhost:8788/`. This uses the real CSP from `dist/_headers`.
- [ ] Check what turning `INDEXABLE` on does. Last run, 22 Dec:
  - [ ] no page has `noindex`, except the 404 page and the Word to PDF lab page
  - [ ] `robots.txt` allows everything except `/word-to-pdf/lab/`, and names `https://shongken.com/sitemap.xml`
  - [ ] the sitemap lists 38 pages, all on `https://shongken.com/`: 14 PDF and site pages, 24 photo pages
  - [ ] canonical links point to `https://shongken.com/...`
- Largest photo file: 14 MB of WebAssembly, under Cloudflare's 25 MiB limit. Photo pages need no COOP/COEP headers.
- [ ] Optional: change `og:site_name` in `Base.astro` from "Shongken PDF" to "Shongken".

## 5. Redirects

- **Photo pages need no redirects.** They have never been public: GitHub Pages only ever deployed `main`.
- **Old github.io addresses** are handled by the PDF move (step 6): each old PDF page points to its shongken.com page. Photo pages never existed there, so they need no stub pages.
- **`www.shongken.com`** goes to `shongken.com` through the Cloudflare redirect rule from the PDF move. Check one photo page: `https://www.shongken.com/us-visa-photo/` should land on `https://shongken.com/us-visa-photo/`.
- **Trailing slashes:** Cloudflare Pages already sends `/us-visa-photo` to `/us-visa-photo/`. Check one.
- **From now on, never rename a photo URL.** If one must change, add a line to `public/_redirects` in Cloudflare's format (`/old-path/ /new-path/ 301`), and keep the old line forever.

## 6. Merge into main

- [ ] Open a pull request `photo-tool` → `main`. Its checks run, and Cloudflare builds a preview of the branch.
- [ ] Open the preview link on a phone and try one preset.
- [ ] Merge. Cloudflare deploys `main` to shongken.com.

## 7. After merging

- [ ] Open `https://shongken.com/sitemap.xml`: it should list 38 pages.
- [ ] Search Console → Sitemaps → resubmit `https://shongken.com/sitemap.xml`. Use URL inspection → "Request indexing" on the hub `/exam-photo-resizer/` and on two or three main pages.
- [ ] Bing Webmaster Tools: resubmit the sitemap.
- [ ] Rich results test (search.google.com/test/rich-results) on one exam page: FAQ, HowTo and breadcrumb should be found, with no errors.
- [ ] Real devices:
  - an iPhone and a low-end Android: make a NEET photo and try the white background
  - real Firefox: the white background
- [ ] Print a 4 × 6 sheet at a photo lab at 100% size and measure one photo. It should be 35 × 45 mm.

## Rollback

Revert the merge commit on `main` and push. Cloudflare redeploys the site from before the merge. Resubmit the old sitemap.
