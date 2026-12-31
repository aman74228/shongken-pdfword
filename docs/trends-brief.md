# Shongken Trends: build brief

You are the product designer, data engineer and developer for a new **Trends** section of the Shongken website. I am Aman. Build it inside the existing site, using the current design system in `CLAUDE.md`. Keep every existing rule there (privacy, licences, no fake proof, SEO).

## Start here

1. Create a branch called `trends` from the branch the live preview builds from. Do not push to `main`: the domain move happens between 7 and 10 January.
2. Save this brief as `docs/trends-brief.md` and add a short "Trends rules" section to `CLAUDE.md` (copy the Rules below).
3. Ask me up to 3 questions only if something blocks you. Then do **Phase 1** and stop.

After each phase: run the tests, run Lighthouse on mobile, push the branch, and send me desktop and phone screenshots of every new page. Wait for my go-ahead.

## What we are building

A free, India-first window on what is rising right now, explained in plain words.

- People come to see what India is into this week, and to play a quick guessing game.
- Marketers, creators and journalists come for free, citable charts.
- It must work with **no database, no server and no cost**: a scheduled job collects data, the site is rebuilt as static pages.

## Rules

1. **Honest wording about data.** Say exactly what was measured. Until Google Trends data is added, never write "India searched". Write "views on Wikipedia in India" or "trending on YouTube in India". Every chart names its source.
2. **Only official, allowed data sources** (listed below). Never scrape Google, Instagram, X or any site that forbids it. Respect each source's terms, rate limits and required User-Agent.
3. **No money anywhere.** No betting, wagers, prizes, rewards or paid entry in the game or Trend Calls. Points only, kept on the visitor's own device.
4. **No made-up explanations.** The site shows facts automatically (rank, views, growth). A "Why it's rising" line appears only when I have written and checked it. Do not call any AI service to write explanations.
5. **Keep it safe.** Exclude from the game, Trend Calls and the "India this week" highlights anything about deaths, disasters, crimes, violence, adult content, individual private people, communal or religious conflict, and elections. They may still appear in a plain list only if a rule below allows it; when unsure, leave them out. Keep a blocklist file and a manual "hide" list I can edit.
6. **No thin pages in Google.** A trend page is indexable only when it has my written explanation. All other trend pages are `noindex`.
7. **Secrets stay secret.** The repo is public. API keys live only in GitHub Actions secrets, never in code, logs, built files or the browser.

## Data sources

Check each source's current documentation and terms before using it, and tell me if anything below is wrong.

1. **Wikimedia Analytics API (no key needed).**
   - Use the pageviews "top per country" endpoint for India (`IN`), if it is available, for the most-viewed articles from India each day. Also use the top articles of Indian-language Wikipedias (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam).
   - Do not present English Wikipedia's global top list as Indian.
   - Remove the Main Page, Special pages, search pages and obvious bot spikes.
   - Send a descriptive User-Agent with a contact address, one request at a time.
   - Check the licence of pageview data and show it on the methodology page.
2. **YouTube Data API v3 (free key).** `videos.list` with `chart=mostPopular` and `regionCode=IN`, a few categories, about 1 unit per call.
   - Read the key from the `YOUTUBE_API_KEY` secret. If the secret is missing, skip YouTube without failing the build.
   - Follow YouTube's API terms: link each video back to YouTube, show YouTube attribution, use official thumbnails, and refresh or delete stored YouTube data within the time the terms require.
3. **Google Trends API: later.** It is an alpha for approved testers. Build the data layer so a new source can be added without changing the pages.

## How it runs

- A GitHub Actions workflow runs every day at 06:00 IST. It fetches data, computes trends and commits small JSON files to `data/trends/`, then the site rebuilds.
- If a fetch fails, keep the previous day's data and show "Last updated" with the real date. Never show empty pages.
- **What counts as rising:** compare the last 7 days with the 28 days before. Show the rank, total and growth percentage. Mark "New" when there was no earlier data. Ignore one-day spikes under a minimum volume.
- **Categories:** AI and tech, Money and economy, Jobs and exams, Culture and entertainment, Sport, Shopping, Other. Assign them with a keyword and Wikipedia-category map in a file I can edit, plus a manual override list.
- Keep 13 months of daily JSON at most; summarise older data into monthly files.

## Pages

Add **Trends** to the main header and the footer.

1. **`/trends/`: India this week.** Headline, "Last updated" date, then the top rising items by category: name, small sparkline, growth, source badge. Filters by category and source. A short "How we measure this" link.
2. **`/trends/[slug]/`: one page per trend.** Title, category, a clear line chart for the last 90 days, current rank, growth, source. The "Why it's rising" box only when I have written it. Related trends. **Download** buttons: chart as PNG and data as CSV, both stamped "Source: Shongken Trends, data from [source]". A "Cite this chart" box with ready-to-copy text and link.
3. **`/trends/game/`: Which got more attention?** Two cards side by side, from the same category and week. The visitor taps one, sees both real numbers, gets a point if right, then the next pair. 10 rounds, then a score with a "Share my score" image. Wording must match the data source (for example "Which was viewed more on Wikipedia in India this week?"). Store the best score and streak in the browser only. Keyboard and screen-reader friendly. **Put the game behind a setting that is off by default**: I will switch it on after checking India's online gaming rules.
4. **`/trends/calls/`: Trend Calls.** Our public predictions, read from `data/trend-calls.json`, which I write. Each call has the claim, the measurable rule for being right, the check date and the result. Open calls first, then a scorecard: calls made, right, wrong, and accuracy. Wrong calls stay visible. The result is worked out automatically from the data on the check date where the rule allows; otherwise I mark it.
5. **`/trends/methodology/`:** sources, what each number means, update times, limits, licences, and how to report a mistake.

## Design

Follow the current design system: white and warm grey, near-black text, purple only for actions and highlights, Inter, thin borders.

- Charts are simple line charts: one purple line, light grid, real dates on the axis, no 3D or gradients. Each chart is server-rendered SVG with readable text alternatives.
- The game must feel quick and playful within the same style: large tap targets, a short reveal animation (respect reduced motion), clear right or wrong colours plus text.
- Phone first. Everything works on a cheap Android over 4G.

## Content files I edit

- `data/trend-notes.json`: my "Why it's rising" lines, one per trend slug.
- `data/trend-calls.json`: Trend Calls.
- `data/trend-hide.json` and `data/trend-blocklist.json`: things to hide.
- `data/trend-categories.json`: the category map.
Write a short guide `docs/trends-editing.md` that shows me how to edit each one.

## Quality bar

- Tests for the trend maths, category mapping, blocklist filtering, game logic and Trend Call scoring, using saved sample data so tests never hit live APIs.
- The workflow is tested with a dry run that writes nothing.
- Lighthouse mobile 95+ on `/trends/` and one trend page. No more than 100 KB of JavaScript before interaction, except on the game page.
- WCAG 2.2 AA.
- Structured data: `Dataset` on trend pages with my notes, `BreadcrumbList` everywhere.

## Phases

- **Phase 1, data:** the workflow, Wikimedia source, YouTube source (skipping cleanly without a key), trend maths, categories, filters, sample JSON, tests. Show me the first real list of rising items for India and tell me what looks wrong. No pages yet.
- **Phase 2, pages:** India this week, trend pages, downloads, methodology, header link.
- **Phase 3, game and Trend Calls,** with the game switched off by default.
- **Phase 4, final checks,** and a list of anything I must do before launch.

Begin with Phase 1.
