# Trends, Phase 3: game and Trend Calls

Built on branch `trends`. Not live until `trends` is merged after the domain move.

## Game: "Which got more attention?" (`/trends/game/`)

- **Off by default.** With `TRENDS_GAME` off in `site.config.mjs`, the page is not built and nothing links to it. Checked: the default build has no game page and no link to it.
- Two topics from the same category, both on Wikipedia in India, this week. Only safe topics (never politics, deaths, disasters, crime or adult content).
- A pair is used only when one topic has at least 1.2 times the views of the other, so Wikimedia's rounding never decides a round. No topic appears twice in one game, and at most 4 rounds come from one category.
- Tap one: both real numbers show, a short bar grows (no motion with reduced motion), and the result is shown in colour plus words ("Right." / "Not this time.") and read out to screen readers.
- 10 rounds, then the score, the best score and the longest run of right answers. These are kept in this browser only (one localStorage entry). Nothing else is stored.
- "Share my score" draws a picture in the browser and opens the phone's share sheet, or downloads it.
- Works fully by keyboard: the question gets focus each round, then Tab and Enter, and focus moves to "Next".

## Trend Calls (`/trends/calls/`)

- Built only once `data/trend-calls.json` has a call. It has none yet, so there is no page and no link today.
- Scorecard (calls made, right, wrong, accuracy), then open calls, then every checked call. Wrong calls stay.
- Every morning the data job checks three kinds of call automatically: **A beats B**, **in the top N** and **over N views**. Other calls wait for you to mark them.
- When a topic dropped below the list on some days, we only know it was under that day's cut-off. If that leaves the answer unclear, the call waits for you instead of guessing.
- Once decided, a result is saved and never worked out again.
- A call about a topic that later becomes unsafe (a death, crime, politics, hidden by hand) is withdrawn. The page says how many.
- The checks refuse money, bet or prize words in calls. How to write calls: `docs/trends-editing.md`.

Screenshots use **sample calls that are not committed**, built from the real data of 30 December.

## Checks

| Check | Result |
|---|---|
| Trends tests | 54 pass (game and call scoring added) |
| Browser test: full game by keyboard, numbers, announcements, stored score, share picture, calls page | Pass in Chromium, Firefox, WebKit |
| Accessibility (axe, WCAG 2.2 AA): game start, round, reveal, end; calls | 0 problems |
| Lighthouse mobile, game and calls | Performance 100, Accessibility 100, Best practices 100; SEO 63 only from the temporary `noindex` |
| Script | Game 3 KB, calls page none |
| Requests to other sites | None |
| Default build (game off, no calls) | No game or calls pages or links; all earlier tests and the SEO audit (201 pages) pass |

## For you
- Check India's online gaming rules, then switch the game on (`TRENDS_GAME` in `site.config.mjs`).
- Write the first Trend Calls when you are ready.
