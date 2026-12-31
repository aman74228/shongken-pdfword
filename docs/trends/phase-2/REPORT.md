# Trends, Phase 2: pages

Built on branch `trends`. Not live: it reaches the site only after the domain move, when `trends` is merged.

## What was built

| Page | What it shows | In Google |
|---|---|---|
| `/trends/` | "Rising in India this week": Biggest rises, then each category; source choice (Wikipedia in India first, then 7 Indian-language Wikipedias labelled "readers anywhere"); category chips; last-updated date | Yes (when the site is indexable) |
| `/trends/<topic>/` | 90-day line chart, views, change, extra views, rank, source; PNG chart and CSV data downloads stamped with the source; "Cite this chart"; related topics; "Why it's rising" only when Aman writes a note | Only with a note |
| `/trends/all/` | Every rising topic as plain numbers, politics included | No |
| `/trends/methodology/` | Sources, what each number means, rules, what is left out, update times, limits, licences, how to report a mistake | Yes |

Trends is in the header and the footer. Charts are drawn on the server as SVG with a text description and a "Show the numbers" table. Days a topic was below a list's cut-off show as gaps, never as zero.

## Safety changes found while building

The language lists had adult, gambling, piracy and fraud topics that Wikidata did not flag. Fixed:
- Each topic's English Wikipedia title (from Wikidata) is now checked against the word lists too, so English words cover every language.
- Native-script words added for sexual topics in Hindi, Marathi, Bengali, Tamil, Telugu, Kannada, Malayalam and Gujarati.
- Gambling, betting, piracy, fraud and scam words added to the "left out" list; anyone with a conviction on Wikidata is left out.
- `trend-hide.json` can now hide a topic in every language by its Wikidata ID (`qids`). Two added: a piracy website and a convicted conman.

These run on GitHub after merge; the saved Wikidata answers are fetched again once to pick up the English titles.

## Checks

| Check | Result |
|---|---|
| Trends tests (`npm run test:trends`) | 44 pass |
| Browser test (filters by keyboard, PNG opened, CSV checked, copy, no outside requests, no sideways scroll at 390 px) | Pass in Chromium, Firefox, WebKit |
| Accessibility (axe, WCAG 2.2 AA) on all four page types, phone and desktop | 0 problems |
| Script before interaction | 2.6 KB on /trends/, 4.3 KB on a topic page (limit 100 KB) |
| Lighthouse mobile, /trends/ and a topic page | Performance 100, Accessibility 100, Best practices 100. SEO 63 only because of `noindex` (temporary link; topic pages are noindex by design) |
| LCP / CLS | 0.9 s / 0 |
| Site-wide UI test, header test, SEO audit (201 pages) | Pass (two header pictures updated for the new Trends link) |

## Not done yet
- YouTube: appears once a `YOUTUBE_API_KEY` secret is added.
- No "Why it's rising" notes yet, so no topic page is in Google.
- Screenshots use the data saved on 30 December, recomputed with the new rules.
