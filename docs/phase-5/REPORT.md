# Phase 5: pages, writing and SEO

## New pages

| Page | What is on it |
|---|---|
| `/about/` | Why the site exists, how it works in the browser, what it costs, the tool list. |
| `/privacy/` | Files never uploaded; what is kept in the browser (the converter, the brief homepage hand-off) and why; no cookies, analytics or ads; GitHub Pages logs; how changes will be announced. |
| `/terms/` | Plain terms: free use, files stay yours, check important results, no warranty, Indian law. |
| `/contact/` | Report problems or suggest tools through GitHub issues, with a warning not to attach private files. |
| `/licenses/` | Every library and font sent to browsers, with version, licence and full licence text. Built from `node_modules` at build time, so it stays correct when packages change. |
| `404` | Friendly "page not here" with links to every tool. |

Reading pages use a white content panel, as the brief allows. The footer now has three columns: Convert, Edit pages, Shongken PDF.

## SEO

- Every page has a unique title, description, H1 and canonical URL (checked by `tests/seo-audit.py`: 16 pages, 0 problems).
- Structured data: `WebSite`, `WebApplication` and `FAQPage` on the home page; `WebApplication`, `BreadcrumbList` and `FAQPage` on tool pages; `BreadcrumbList` on reading pages. No rating markup.
- Open Graph and Twitter tags on every page, with a share picture per tool (`public/og/`, made by `scripts/make-og.mjs`).
- `sitemap.xml` lists the 14 public pages (not the engine test page or 404).
- `robots.txt`: blocks everything while `INDEXABLE` is off; when it is on, allows everything except the engine test page and lists the sitemap. (It only takes effect at the root of a domain, so it matters after the move to the .com.)
- The engine test page and 404 always carry `noindex`.
- No link is "click here"; the audit checks link text and that every internal link and asset exists.

## Lighthouse (mobile, with `INDEXABLE` on)

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Home | 99 | 100 | 100 | 100 | 1.7 s | 0 |
| Word to PDF | 99 | 100 | 100 | 100 | 2.0 s | 0 |
| PDF to Word | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| Merge PDF | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| Split PDF | 100 | 100 | 100 | 100 | 1.7 s | 0 |
| JPG to PDF | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| Privacy | 100 | 100 | 100 | 100 | 1.2 s | 0 |
| Licences | 100 | 100 | 100 | 100 | 1.4 s | 0 |

(Run locally. Word to PDF loses a point to its one-time isolation reload, which it needs for the converter.)

Fixed along the way: the page tools had a hidden download link without an address, which search engines count as a broken link. It is now a button.

## Regression checks

Word to PDF, PDF to Word, homepage hand-off and all page tools pass again. Page tools pass in Chromium, Firefox and WebKit. No page scrolls sideways at 360, 390, 768, 1024 or 1440 px.

## For Aman to decide

- **Contact:** the page points to GitHub issues, because no public email was given. If you want an email address on it, tell me which one.
- **Legal text:** the privacy and terms pages are written plainly and honestly but are not legal advice. Have them checked before adding ads.
- **About page** says Shongken is "a small independent studio". Change it if you want to say more (or less) about yourself.
- **LibreOffice fonts:** a few fonts inside the LibreOffice package (Culmus Hebrew fonts) are GPL with a font exception. They come unchanged inside the MPL engine and the exception allows use in documents, so this does not affect our code, but it is listed openly on the licences page.

## Screenshots

`docs/phase-5/`: about, privacy, terms, contact, licences and 404 at 390 px and 1440 px, and the footer.
