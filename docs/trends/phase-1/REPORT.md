# Trends, Phase 1: data

Branch `trends`. No pages yet, so this phase has no screenshots and no Lighthouse run.

## What is built

- **Daily job:** `scripts/trends/update.ts`, run by `.github/workflows/trends.yml` at 06:00 IST.
  1. It fetches every missing day, one request at a time, and retries a day whose lists failed.
  2. It looks up Wikipedia categories (cached for 30 days).
  3. It computes the trends and writes `data/trends/latest.json`.
  4. It tidies the storage: after 13 months, days become monthly totals; YouTube rows go after 30 days.
- **Committing and rebuilding:** the workflow commits the data and then asks for a site rebuild, because a push made by the workflow cannot start one by itself.
- **When a source fails:** its older data stays, and each list records its real last date.
- **Dry run:** `--dry-run` fetches and computes but writes nothing.
- **Sources:**
  - Wikimedia: India's "top per country" list, plus the top lists of the eight Indian-language Wikipedias.
  - YouTube: skipped cleanly without a key.
  - Adding a source later, such as Google Trends, means adding one entry in `src/trends/sources/index.ts` and one fetcher. The pages read only `latest.json`.
- **Maths:** compares the daily average of the last 7 days with the 28 days before.
  - **Growth:** a percentage.
  - **New:** marked when an item was absent all 28 days.
  - **Rank:** by 7-day total.
  - **One-day spikes:** dropped when small.
  - **"Rising" order:** by extra views over a normal week. A list ordered by percentage put small new items above a film with 2 million views.
- **Rules you edit:**
  - `data/trend-categories.json`
  - `data/trend-blocklist.json`, which includes an `allow` list for mistakes
  - `data/trend-hide.json`
  - `data/trend-notes.json`
  - `data/trend-calls.json`
  - Guide: `docs/trends-editing.md`.
- **Tests:** `npm run test:trends`, 30 passing.
  - What they cover:
    - the trend maths;
    - categories;
    - the blocklist, hide and allow lists;
    - slugs;
    - the source filters;
    - YouTube without a key, and with a key (the key never appears in any message);
    - a full run and a dry run (the dry run writes nothing);
    - retrying failed days;
    - the 13-month and 30-day housekeeping.
  - The tests use made-up sample responses in the real API formats and never call live APIs.
  - Game logic and Trend Call scoring come in Phase 3 with their pages.

## The first real list (India, week ending 29 December 2026)

Source: Wikimedia "most viewed articles from India", 40 days fetched (6 days still missing because of throttling, see below).

**This list is for review only: the site would show none of it yet.** The site holds back anything whose Wikipedia categories we could not read, because the categories are how we spot deaths, disasters and elections. From this server none could be read. So `latest.json` is empty today, which is the safe result.

Adult content is left out of this table; flags are shown instead of applied.

| # | Article | Wiki | Growth | Views, 7 days | Extra over a normal week | Category (keywords only) | Flags |
|---|---|---|---|---|---|---|---|
| 1 | King (2026 film) | en | +1476% | 19,85,400 | 18,59,461 | Culture and entertainment | no categories |
| 2 | National Payments Corporation of India | en | +1493% | 7,16,400 | 6,71,417 | Other | no categories |
| 3 | Irandu Vaanam | en | +4171% | 4,65,300 | 4,54,404 | Other | no categories |
| 4 | Aakasamlo Oka Tara | en | +598% | 4,62,700 | 3,96,443 | Other | no categories |
| 5 | Avengers: Doomsday | en | +37% | 8,46,700 | 2,26,926 | Other | no categories |
| 6 | Hail Mary (2026 film) | en | +1245% | 1,97,700 | 1,83,000 | Culture and entertainment | no categories |
| 7 | Clint Eastwood | en | New | 1,58,600 | 1,47,948 | Other | no categories |
| 8 | Dada (2026 film) | en | +1041% | 1,30,200 | 1,18,787 | Culture and entertainment | no categories |
| 9 | Athimanoharam | en | +914% | 1,24,100 | 1,11,865 | Other | no categories |
| 10 | 2026 Chandigarh Municipal Corporation election | en | +981% | 1,22,400 | 1,11,078 | Other | sensitive: election; no categories |
| 11 | PMSF | en | +255% | 1,43,200 | 1,02,904 | Other | no categories |
| 12 | Aadhaar | en | +171% | 1,63,000 | 1,02,891 | Other | no categories |
| 13 | Harry Potter (TV series) | en | +916% | 1,11,300 | 1,00,343 | Culture and entertainment | no categories |
| 14 | Bigg Boss Kannada season 13 | en | +399% | 1,21,600 | 97,252 | Culture and entertainment | no categories |
| 15 | K. Jayakumar | en | New | 1,07,600 | 96,948 | Other | no categories |
| 16 | Dune: Part Three | en | +82% | 2,08,600 | 93,709 | Other | no categories |
| 17 | Mamitha Baiju | en | +479% | 1,12,000 | 92,643 | Other | no categories |
| 18 | Dulquer Salmaan | en | +473% | 1,01,100 | 83,448 | Other | no categories |
| 19 | Siddharth Anand | en | +362% | 1,03,100 | 80,791 | Other | no categories |
| 20 | List of highest-grossing films | en | +146% | 1,32,800 | 78,778 | Other | no categories |
| 21 | Medha Shankr | en | New | 84,800 | 74,148 | Other | no categories |
| 22 | Ruhani Sharma | en | +529% | 85,800 | 72,165 | Other | no categories |
| 23 | Vishnu Vishal | en | +580% | 78,400 | 66,865 | Other | no categories |
| 24 | Abhay Verma | en | +281% | 89,600 | 66,074 | Other | no categories |
| 25 | Jumanji: Open World | en | +526% | 74,100 | 62,261 | Other | no categories |
| 26 | Sheikh Hasina | en | +553% | 71,000 | 60,135 | Other | no categories |
| 27 | Aryan Khan | en | +524% | 67,400 | 56,596 | Other | no categories |
| 28 | Vrushakarma | en | +93% | 1,16,500 | 56,209 | Other | no categories |
| 29 | Kalpana Chawla | en | +490% | 67,200 | 55,817 | Other | no categories |
| 30 | Shah Rukh Khan | en | +198% | 83,500 | 55,439 | Other | no categories |

## What looks wrong

1. **Wikimedia throttles this cloud server heavily.**
   - Plain requests got HTTP 429. Adding our User-Agent with the contact link helped, then the throttling came back for the whole server address.
   - Fetching 40 days took about an hour, and 6 days still failed (23 of 28 base days are covered). Failed days are retried on the next run.
   - Every category lookup on English and Hindi Wikipedia was refused, which is why everything above is "no categories" and the category column is mostly "Other".
   - GitHub's servers may fare better, but I could not test that: the workflow's first run has been waiting for a GitHub runner for over an hour.
   - If GitHub is throttled too, Wikimedia offers free personal API tokens with higher limits. That would be a `WIKIMEDIA_API_TOKEN` secret: no cost, but you would create a Wikimedia account.
2. **Bot traffic is real.** These were blocked by the adult-content rules:
   - ".xxx" at about 3 lakh views a day;
   - "XXXX (beer)";
   - "XXXXX (album)".

   *National Payments Corporation of India* jumped from 42,000 to 3,23,000 views in one day. It could be news or bots; please check it. If you want to hide it, add it to `trend-hide.json`.
3. **Possible deaths show as "New".** *Clint Eastwood* (1.6 lakh views, absent before) and *K. Jayakumar* are the kind of sudden rise that often follows a death. The category lookup (for example "2026 deaths") is what catches these, so the site will not show them until it works.
4. **Indian-language articles.**
   - The blocklist had only English words, so a Hindi adult-film title, a Hindi talk page and a Hindi article on the 2027 elections slipped through in the first run. I added Hindi words and a namespace check.
   - Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada and Malayalam articles are now held back ("not reviewed") until someone who reads each language adds blocklist words.
   - English and Hindi count as reviewed. Please confirm the Hindi words in `data/trend-blocklist.json`.
5. **Politics.** *Sheikh Hasina* and *Chandigarh Municipal Corporation* are not covered by the rules: they are not elections, violence or deaths by title. Tell me if political figures should be sensitive too.
6. **Growth percentages are large.** For example, +1,476% for *King*. We keep India's top 500 articles a day, so a quiet week before a release is estimated from the 500th article's views. That makes growth an "at least" figure, never an inflated one. Pages should lead with views and "extra views this week", with the percentage second.

## Corrections to the brief's source notes

- **Wikimedia "top per country"** exists for India.
  - It counts readers in India across all Wikimedia projects, so I keep only Wikipedia articles.
  - Counts are rounded up for privacy (`views_ceil`), so pages should say "about".
  - A day's figures appear some hours after the day ends.
- **The Indian-language Wikipedia lists** count readers anywhere, not only in India. They are labelled "views on Hindi Wikipedia (readers anywhere)", never "in India".
- **YouTube's figures and storage limit:**
  - YouTube gives lifetime view counts, so I store each day's snapshot and use views gained per day.
  - YouTube's terms limit how long API data may be kept (30 days, unless refreshed), so YouTube can only compare the last 7 days with the 23 before, not 28.
  - YouTube retired its public Trending page in 2025, so the API's "most popular" chart needs a check once a key exists.
- **Not verified:**
  - Two documentation pages: Wikimedia's rate-limit page and the CC0 licence statement for pageview data. Reading them from this server was blocked. I will confirm both before the methodology page in Phase 2.
  - The YouTube API behaviour: there is no key to test with.

## Still to do in later phases

- Pages, charts, downloads and the methodology page (Phase 2).
- The game and Trend Calls (Phase 3).
- The daily schedule starts only once the workflow is on `main`, because GitHub runs schedules only from the default branch. Until then, pushes to `trends` run the tests and a dry run on sample data.
