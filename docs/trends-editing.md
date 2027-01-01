# Editing Shongken Trends

Six files in the `data/` folder control what Trends shows. You can edit each one on GitHub: open the file, click the pencil, change it, and commit to `main`. The next daily update (06:00 IST) uses your change. The collected data itself lives on the `trends-data` branch; never edit it by hand.

Each file is JSON, so:

- text goes in "double quotes";
- items in a list are separated by commas, with **no comma after the last one**;
- a mistake breaks the update, and the tests will say which file is wrong.

Every trend has a **slug**: the last part of its page address. For example, `/trends/indian-premier-league/` has the slug `indian-premier-league`. Titles in Indian scripts get a short code, such as `hi-q668`.

## 1. "Why it's rising" notes: `data/trend-notes.json`

One line per trend, written and checked by you. A trend page appears in Google only when it has a note.

```json
{
  "notes": {
    "indian-premier-league": "The 2027 player auction was held on 16 December.",
    "chatgpt": "OpenAI released a new model on 20 December."
  }
}
```

Keep each note to one or two short sentences of fact. Do not guess.

## 2. Trend Calls: `data/trend-calls.json`

These are our public predictions, shown on `/trends/calls/`. The page and its link on `/trends/` appear only once this file has a call. Each call needs:

- **id**: a short name, used once;
- **made**: the date you publish it, like `2027-01-05`;
- **check**: the date it is checked (after `made`);
- **claim**: the prediction in plain words;
- **measure**: one line saying how it is measured, shown under the claim;
- **rule**: what the site checks (see below);
- **result** (optional): `"right"` or `"wrong"`, only if you mark it yourself. Yours always wins.
- **note** (optional): a line shown with the result.

Topics are written as their key: `en.wikipedia:` plus the article title with underscores, copied from the article's address. For example `en.wikipedia:King_(2026_film)`. The list is `wiki-in` (Wikipedia in India).

Three kinds of rule are checked automatically every morning once the check date has data:

| Rule | Right when |
|---|---|
| `{"type": "beats", "list": "wiki-in", "a": "…", "b": "…"}` | topic a had more views than b in the 7 days ending on the check date |
| `{"type": "top", "list": "wiki-in", "key": "…", "n": 10}` | the topic was in the top n of that day's list on the check date |
| `{"type": "over", "list": "wiki-in", "key": "…", "views": 500000}` | the topic had more than that many views in the 7 days ending on the check date |
| `{"type": "manual"}` | you write `result` yourself |

If a topic dropped below the list on some days, we only know its views were under that day's cut-off. When that leaves the answer unclear, the call shows "Waiting for a check" with the numbers, and you mark it.

```json
{
  "calls": [
    {
      "id": "king-v-dune",
      "made": "2027-01-05",
      "check": "2027-01-20",
      "claim": "King (2026 film) will be viewed more than Dune: Part Three in the week to 20 January.",
      "measure": "Views on Wikipedia in India, 14 to 20 January.",
      "rule": { "type": "beats", "list": "wiki-in", "a": "en.wikipedia:King_(2026_film)", "b": "en.wikipedia:Dune:_Part_Three" }
    }
  ]
}
```

- Wrong calls stay on the page. Never delete them, and do not change a call after you publish it.
- A call about a topic that later becomes unsafe to show (a death, crime, politics, or hidden by hand) is withdrawn automatically. The page says how many calls were withdrawn.
- No money, bets or prizes in the wording. The checks refuse them.

## 3. The game: `site.config.mjs`

The game ("Which got more attention?" at `/trends/game/`) is off. When off, the page is not built and nothing links to it. To switch it on after checking India's online gaming rules, change `TRENDS_GAME` to `'true'` in `site.config.mjs` (or set the `TRENDS_GAME` variable in the deploy). It needs at least 10 fair pairs of safe topics in a week; otherwise it stays off by itself.

## 4. Hiding something by hand: `data/trend-hide.json`

Put a slug in `slugs` to hide that trend everywhere. You can also put a raw source key in `keys`:

- a Wikipedia title with underscores, such as `Some_Article`;
- for the India list, include the project, such as `en.wikipedia:Some_Article`;
- a YouTube video ID.

To hide a topic in every language at once, put its Wikidata ID (the Q number on wikidata.org) in `qids`.

Write why in `_notes`, keyed by the same Q number or slug, with a date after which it is safe to remove. The job ignores `_notes`.

**Recent deaths.** Wikidata is often days behind. So every day the job also asks English Wikipedia whether each person in the lists has been put in the "2026 deaths" or "2027 deaths" category, and when. If that happened in the last 60 days, the person is left out, the same as a Wikidata date of death. If Wikipedia shows a death before either does, add the person's Q number here by hand, as was done for K. Jayakumar.

```json
{ "slugs": ["some-trend"], "keys": ["en.wikipedia:Some_Article"], "qids": ["Q12345"] }
```

## 5. Safety rules from Wikidata: `data/trend-wikidata.json`

Every Wikipedia article, in every language, is checked against Wikidata, the shared database behind Wikipedia. An article with no Wikidata item is left out, because we cannot check it.

- **recentDeathDays** (60): a person who died in the last 60 days is left out everywhere.
- **hide**: adult content. Never shown.
- **sensitive**: disasters, accidents, crime, violence, war, epidemics. Left out everywhere.
- **listOnly**: elections, political parties, politicians (and anyone with a party listed). Shown in the full list as plain data only; never in highlights, the game or Trend Calls.
- **categories**: which types and jobs go in which category, for example `"Q11424": "film"` goes in Culture.

Each rule is a Wikidata ID and its English name, for example `"Q8068": "flood"`. Find an ID by searching wikidata.org. **types** match what an article is ("instance of"), including broader types: a "municipal election" counts as an "election". **occupations** match a person's job. Every run checks that each ID still has the name you wrote; a mismatch shows in the run summary.

## 6. The word list (backup): `data/trend-blocklist.json`

Words catch what Wikidata misses, in every language.

- **blocked**: adult content, never shown. **partOfWord** matches inside words (so "porn" catches "Pornhub").
- **sensitive**: deaths, disasters, crime, violence. Left out everywhere.
- **listOnly**: elections and politics words. Full list only.
- **keywords** match whole words in the title.
- **allow**: slugs that a rule caught by mistake. For example, a film called "War 2" is caught by the word "war". Allowed trends show again, unless you also hid them. (Allow does not undo a Wikidata rule; use a category override and tell Claude if Wikidata is wrong.)
- **mainPages**, **namespaces** and **titles**: pages that are not real topics. Each Wikipedia's own namespace names (Talk, User, वार्ता…) are also read from it automatically.

When unsure, add it. It is easier to allow something back than to explain why it showed.

## 7. Categories: `data/trend-categories.json`

There are seven categories:

- `ai-tech`
- `money`
- `jobs-exams`
- `culture`
- `sport`
- `shopping`
- `other`

Wikidata decides the category first (section 4). When it has no answer, the words here are used: each category has **keywords** (whole words in the title).

- The category with the most matches wins. A keyword counts twice as much as a category match.
- **youtubeCategories** maps YouTube's own category numbers to ours. For example, 17 is Sports.
- **overrides** wins over everything else:

```json
"overrides": { "some-trend": "money" }
```

For Indian scripts, add the words as they are written, for example `"क्रिकेट"`.

## Checking your change

The checks run by themselves on GitHub after every commit: open **Actions → Trends data**. A red cross means a file has a mistake; the log says which one.

## Religion and law (Aman, 1 Jan 2027)

Religious buildings, deities, religious texts, religions, and religious leaders (guru, saint, cleric, theologian), plus proposed laws such as the Uniform Civil Code, follow the politics rule: full list only, never in highlights, the game or Trend Calls. The rules are in `listOnly` in `data/trend-wikidata.json`. Festivals and holidays (Christmas, Diwali) go to Culture and may be highlighted. Lists of films and filmographies go to Culture.

## Places (Aman, 1 Jan 2027)

Anything Wikidata calls a country, state or city (`places` in `data/trend-wikidata.json`, including narrower types such as "sovereign state" or "big city") is a place. A place always goes to Other and never counts as politics, whatever else Wikidata says: Cuba is also a "communist state", which leads up to "political party". Places appear in the full list and highlights but never in the game or Trend Calls, and a call about a place is withdrawn. Only adult content and the hide list beat this rule. Animals stay in Other.
