# Launch checklist

What Aman needs to do to move from github.io to the .com, in order. Each step says where to do it.
Claude has done everything that can be done without the domain, and tested it (see `docs/trends/phase-4/REPORT.md`).

## Before moving day

1. **Buy the domain.** Any registrar works. Cloudflare Registrar sells at cost and makes steps 3 and 4 shorter.
2. **Create a Cloudflare Pages project** from this GitHub repo (Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `aman74228/shongken-pdfword`).
   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Build command | `npm run build:cloudflare` |
   | Build output | `dist` |
   | Environment variable `DOMAIN` | `https://yourdomain.com` (no slash at the end) |
   | Environment variable `NODE_VERSION` | `22` |

   The build refuses to run without `DOMAIN`, so the site can never go live with the wrong address.
3. **Add the domain** to the Pages project (Custom domains → Set up a domain). Add both `yourdomain.com` and `www.yourdomain.com`, and make `www` redirect to the bare domain.
4. **Set up hello@ email.** Cloudflare dashboard → your domain → Email → Email Routing → add `hello@yourdomain.com` → forward to your Gmail. Send a test email. The Contact page shows hello@ on the .com build, so do this before launch.
5. **Cloudflare Web Analytics:** Pages project → Metrics → Web Analytics → Enable. The .com build already allows its script and the Privacy page describes it. If you ever switch it off, set `CF_ANALYTICS=false` in the project's environment variables so the Privacy page stops mentioning it.
6. **Deploy hook for Trends** (so /trends/ refreshes daily on Cloudflare): Pages project → Settings → Builds → Deploy hooks → add one for `main`. Copy its URL into a GitHub Actions secret called `CF_DEPLOY_HOOK` (repo → Settings → Secrets and variables → Actions). Never paste it anywhere else: anyone with it can trigger builds.

## Moving day (7–10 January)

7. **Merge the branches into `main`** in this order: `photo-tool` (if not merged yet), then `trends`. Claude can do this when you say go.
8. **Check that the `trends-data` branch exists** with `data/trends/latest.json` on it (it does today). The "Trends data" workflow already runs daily from `main`. Until step 7 it uses the collector code from the `trends` branch; after the merge it uses main's own code by itself.
9. **Open the live site** and check: home, Word to PDF (convert one file), one photo tool, /trends/, /contact/ (shows hello@), and `yourdomain.com/robots.txt` (no `Disallow: /`, has the sitemap line).
10. **Google Search Console:** add the domain (DNS check through Cloudflare), then submit `https://yourdomain.com/sitemap.xml`. Do the same in Bing Webmaster Tools if you like.
11. **Turn github.io into redirects** (when you say go, not before): Claude changes the build step in `.github/workflows/deploy.yml` on `main` to `DOMAIN=https://yourdomain.com npm run build:redirect` and uploads `dist-redirect`. Every old address then sends visitors to the same path on the .com (keeping `?…` and `#…`), with a canonical tag and noindex, and clears the old Word to PDF engine cache from their browser. Test first: `DOMAIN=… node scripts/make-redirect-site.mjs && node tests/e2e/redirect-site.mjs`.

## Optional, any time

- `WIKIMEDIA_TOKEN` secret: a free Wikimedia API token makes the daily Trends fetch less likely to be throttled.
- `YOUTUBE_API_KEY` secret: adds the YouTube lists. Free, from Google Cloud; YouTube's terms then apply (we delete rows after 30 days).
- **Turn on the Trends game:** only after you have checked that a points-only guessing game is fine where you publish. Set `TRENDS_GAME=true` in Cloudflare's environment variables.
- **Write trend notes** in `data/trend-notes.json`. A trend page is indexed by Google only once it has your note.
- **Add Trend Calls** in `data/trend-calls.json` (guide: `docs/trends-editing.md`).
- **Before adding ads:** update the privacy page, loosen the CSP in `scripts/write-headers.mjs` for the ad network, and keep ads off `/word-to-pdf/` (it is cross-origin isolated).
