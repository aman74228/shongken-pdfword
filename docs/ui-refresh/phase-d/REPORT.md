# UI refresh, Phase D: info pages, footer, final checks

Branch `ui-refresh`. With this phase every page on the site uses the new design, and the old design's code is gone.

## What changed

- **Reading pages** (About, Privacy, Terms, Contact, Licences, through `ReadingPage.astro`): a breadcrumb, headline, intro and "Last updated" line above a thin divider, then one reading column of up to 680 px. The old dark title panel and the white "paper" sheet are gone. Notes such as "Please do not send private documents" use the warning style. Contact's GitHub button is now the purple primary button.
- **Licences:** quiet grey licence tags. Each licence text can now be scrolled with the keyboard: the new check found that the open text boxes could not be reached by Tab, and that was fixed (WCAG 2.1.1).
- **404:** a headline, a line of help and a "Go to the home page" button. Below them, the same tool grid as the homepage, so every tool is one click away.
- **Engine lab** (`/word-to-pdf/lab/`, noindex): the same plain test page, now light in the site's colours instead of dark.
- **Footer:** the new footer is on every page except the lab, which never had one: four columns, the independence line and the licences link.
- **Share pictures** (`public/og/`, 33 files): redrawn white with Inter and one purple accent line, from a shared style in `scripts/og-style.mjs`. The homepage picture now uses the homepage headline.
- **Old design removed:**
  - files: `Base.astro`, `src/brand/styles/`, the old Header and Footer, `FoldPill`, `RouteDiagram`, and the Schibsted Grotesk font files;
  - packages: `motion` and `@fontsource-variable/schibsted-grotesk`. They are off `/licenses/` too.

## New check: every page

`tests/e2e/ui-system.mjs` now opens every page in the sitemap (38), plus the 404 and the lab, at 1440, 1024, 768, 390 and 360 px. On each page it checks that:

- the text is set in Inter;
- there are no dark sections and no gradients;
- two grey bands never sit next to each other;
- the page does not scroll sideways;
- the header and footer are there.

It also runs axe on the reading pages and the 404 at 390 and 1440 px.

## Checks

| Check | Result |
|---|---|
| ui-system (with the every-page sweep), header | pass in Chromium, Firefox, WebKit |
| word-to-pdf, pdf-to-word, page-tools, handoff, a11y | pass (Chromium) |
| phones (iPhone 15, Pixel 7) | 37 pass |
| photo-tool (+ phone), photo-pages, photo-all-presets (32), photo-extras, photo-phase4, photo-a11y | pass (Chromium) |
| `npm run test:photo` | 127 pass, 0 fail |
| SEO audit / photo site audit | 41 pages, 0 problems / all passed |

**Lighthouse, mobile, Cloudflare build:** home, Word to PDF, PDF to Word, exam photo resizer, NEET, About and Licences all score 100 / 100 / 100 / 100. LCP is 0.9 to 1.2 s and CLS is 0.

## Still inconsistent (for your decision)

1. **Phone headline size on photo pages.** It is 30 px, while the brief says 36 to 40 px, which PDF and reading pages use. I made it smaller so the photo tool's Choose button fits on a 390 × 844 screen without scrolling. A 36 px headline pushes it out of view on exam pages with long names (for example "NEET 2026 photo size and resizer").
2. **The intro moves on phones on photo pages only.** It sits under the card there, for the same reason. PDF pages keep it above the card because their card is shorter.
3. **Related links look different.** Photo pages use small chips; PDF pages use tool cards with icons. Chips suit the longer lists of exam pages. I can switch them to cards if you prefer one look.
4. **The exam list** on `/exam-photo-resizer/` uses cards without icons. Every exam would get the same icon, so I left them out.
5. **Word to PDF on GitHub Pages scores 96 in some Lighthouse runs** (LCP 2.7 s), because of its one-time isolation reload. On Cloudflare it scores 100. This goes away after the domain move.
6. **Old share pictures may stay in caches.** WhatsApp, LinkedIn and X can keep showing the old dark pictures for a while after the move. Their link-preview tools can refresh them.
7. **Technical, not visible:** the colours are still split into `palette.css` and `core.css`. That split was only needed while old and new pages lived side by side. It is harmless, and merging the files is a cleanup for later.
8. **History:** the Word report (`scripts/make-report.mjs`) and the earlier phase reports describe the old dark design. I left them as a record.

## Screenshots

`*_d.png` is 1440 × 900 and `*_m.png` is 390 × 844, both first screen. `full/` has whole pages (Privacy, 404, lab).
