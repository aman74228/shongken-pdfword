> **Updated 31 Dec 2026:** the setting is now `DOMAIN` (was `SITE_URL`). The full launch list is `docs/launch/CHECKLIST.md`.

# Moving Shongken PDF to Cloudflare Pages and a .com

The code is ready. Every step below happens in a web browser, on Cloudflare's and Google's sites. Allow about an hour, plus up to a day for the domain to start working everywhere.

`yourdomain.com` below stands for the domain you buy.

## Why we are moving

- GitHub Pages does not allow running a business (ads) on its free hosting. Cloudflare Pages does.
- Cloudflare can send the security headers Word to PDF needs. On GitHub we fake them with a helper script (coi-serviceworker), which costs a page reload on the first visit.
- A .com of your own looks trustworthy, and search engines only use `robots.txt` at the root of a domain.

## What is already done in the code

- `npm run build:cloudflare` builds the site for the root of a domain with search indexing switched on. It refuses to run until `DOMAIN` is set, so the site can never go live with the wrong address in it.
- `dist/_headers` (made by `scripts/write-headers.mjs`) tells Cloudflare to:
  - isolate `/word-to-pdf/` (the COOP and COEP headers LibreOffice needs);
  - stop every page from sending data to any other website (Content Security Policy, `connect-src 'self'`). This turns "your files never leave your device" into a rule the browser enforces;
  - cache files whose names change with their content for a year.
- No file is over 25 MiB: the build in GitHub Actions fails if one is.
- Tested locally with Cloudflare's own server (`wrangler pages dev`): all tools pass in Chromium, Firefox and WebKit, and the headers come out as intended.

## Before you start: choose a domain

1. Pick a short name that is easy to say and spell. Try a few in a domain search. `shongken.com` would suit the brand and leave room for products other than PDF.
2. **This is the only part that costs money:** about US$10 to $12 a year for a .com. Cloudflare Registrar sells at cost with no markup, which keeps DNS and hosting in one place. Any registrar works.
3. Turn on auto-renew, so the domain cannot lapse.

## Step 1: Cloudflare account

1. Sign up at dash.cloudflare.com. The free plan is enough.
2. Turn on two-factor sign-in (My Profile → Authentication).

## Step 2: create the Pages project

1. **Workers & Pages → Create → Pages → Connect to Git.**
2. Connect GitHub and choose `aman74228/shongken-pdfword`.
3. Settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | `npm run build:cloudflare` |
   | Build output directory | `dist` |

4. **Environment variables (Production):**

   | Name | Value |
   |---|---|
   | `DOMAIN` | `https://yourdomain.com` (no slash at the end) |
   | `NODE_VERSION` | `22` |

5. Save and deploy. The first build takes about 3 minutes.
6. Open the `*.pages.dev` address Cloudflare gives you and try each tool. Word to PDF should start without the extra reload, because Cloudflare now sends the headers.

## Step 3: connect the domain

1. In the Pages project: **Custom domains → Set up a domain →** `yourdomain.com`. Add `www.yourdomain.com` too.
2. If you bought the domain at Cloudflare, it sets up DNS by itself. If not, Cloudflare shows the records to add at your registrar.
3. Redirect `www` to the main address: **Rules → Redirect Rules →** "Redirect from WWW to root" template.
4. Wait until the domain opens with a padlock (usually minutes, sometimes a few hours).

## Step 4: check it works

Tell me the address and I will run the full test suite against it. To check by hand:

- [ ] Home, every tool, About, Privacy, Terms, Contact and Licences open.
- [ ] `https://yourdomain.com/robots.txt` lists the sitemap.
- [ ] `https://yourdomain.com/sitemap.xml` lists 14 pages, all on the new domain.
- [ ] A made-up address shows the "This page is not here" page.
- [ ] Word to PDF converts a file on your phone and computer.
- [ ] View the page source: there is no `noindex` line.

## Step 5: tell search engines

1. **Google Search Console** (search.google.com/search-console): add a "Domain" property and verify it with the DNS record Google gives you (Cloudflare → DNS → Add record).
2. Sitemaps → submit `https://yourdomain.com/sitemap.xml`.
3. **Bing Webmaster Tools** (bing.com/webmasters): import the site from Search Console.

## Step 6: retire the GitHub Pages copy

Do this only after the new domain works.

1. Ask me to replace the GitHub Pages site with small pages that send visitors to the new address. GitHub cannot do real redirects, so each old page will point to its new one.
2. Later, you can switch Pages off: repository **Settings → Pages**.

## Before adding ads

This is a separate step, not part of the move.

- [ ] Update the Privacy page first: which ad company, what it collects, and cookies.
- [ ] In the EU and UK, personalised ads need a consent banner. Ad networks offer certified ones.
- [ ] Loosen the Content Security Policy in `scripts/write-headers.mjs` for the ad network's addresses. Keep `connect-src` as tight as the network allows.
- [ ] Do not put ads on `/word-to-pdf/`: its isolation blocks most ad scripts. The other pages are fine.
- [ ] Add the `ads.txt` file the ad network gives you to `public/`.
- [ ] Ad networks usually want About, Privacy, Contact and real content. These pages already exist.

## If something goes wrong

- **The build fails on Cloudflare:** open the build log and send it to me. A missing `DOMAIN` gives a clear message.
- **Word to PDF says the browser is not supported:** the headers did not apply. Check that the build output directory is `dist` and that `dist/_headers` exists in the build log.
- **Back out:** GitHub Pages keeps working until you switch it off, so the old address stays live throughout.
