# Merging `photo-tool` into `main`

Do this only after the PDF site is live on shongken.com (Cloudflare Pages, 7–10 January).

## 1. Before merging

- [ ] PDF site live on shongken.com and stable for a few days.
- [ ] Re-check the notices: any new bulletin (NEET 2027, JEE Main 2027, SSC 2026, IBPS/SBI 2026)? Update `src/data/photo-specs.ts`, the quotes and the check dates. Run `npm run test:specs`.

## 2. Merge

- [ ] On `photo-tool`: `git fetch origin main && git merge origin/main`.
- [ ] Expect conflicts in: `Header` product name (404, index, ReadingPage, ToolPage), `src/pdf/nav.ts`, `src/pages/sitemap.xml.ts`, `src/pdf/licenses.ts`, `scripts/prepare-engines.mjs`, `.gitignore`, `package.json`, `package-lock.json`, `CLAUDE.md`. Keep both sides in each.
- [ ] `npm ci && npm run build`.

## 3. Checks (all must pass)

```bash
npm run test:photo && npm run test:specs && npx astro check
```
```bash
node tests/e2e/photo-pages.mjs http://localhost:4321/ chromium
```
```bash
node tests/e2e/photo-tool.mjs http://localhost:4321/ chromium
```
```bash
node tests/e2e/photo-extras.mjs http://localhost:4321/ chromium
```
```bash
node tests/e2e/photo-a11y.mjs http://localhost:4321/ chromium
```
```bash
node tests/e2e/a11y.mjs http://localhost:4321/ chromium && node tests/e2e/phones.mjs http://localhost:4321/
```
```bash
python3 tests/seo-audit.py
```

Repeat the e2e runs in `firefox` and `webkit`.

## 4. Cloudflare

- [ ] `SITE_URL=https://shongken.com npm run build:cloudflare`, then `npx wrangler pages dev dist` and run `photo-extras` against it (real CSP).
- Largest photo file: 13.8 MB WebAssembly, under the 25 MiB limit.
- CSP already allows `wasm-unsafe-eval` for the background tool. Photo pages need no COOP/COEP.
- [ ] Consider changing `og:site_name` in `Base.astro` from "Shongken PDF" to "Shongken".

## 5. After merging

- [ ] Indexing is on; resubmit `sitemap.xml` in Search Console.
- [ ] Real phones: an iPhone and a low-end Android. Try the white background on both.
- [ ] Real Firefox: white background.
- [ ] Print a 4 × 6 sheet at a photo lab at 100% size and measure one photo (35 × 45 mm).

## Rollback

Revert the merge commit on `main` and push. Cloudflare redeploys the previous site.
