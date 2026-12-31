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

These are our public predictions. Each call needs:

- **id**: a short name;
- **claim**: the prediction in plain words;
- **rule**: exactly how we decide if it was right;
- **made**: the date the call was made;
- **check**: the date we check it;
- **result**: `"open"`, `"right"` or `"wrong"`.

The page that reads these files comes in Phase 3. The rule format the site can check automatically will be added then, so write rules in plain words for now.

```json
{
  "calls": [
    {
      "id": "ipl-auction-2027",
      "claim": "The IPL will be in the top 10 Sport trends in the week of the auction.",
      "rule": "Indian Premier League is in the top 10 rising Sport items on Wikipedia in India on the check date.",
      "made": "2027-01-05",
      "check": "2027-01-20",
      "result": "open"
    }
  ]
}
```

Wrong calls stay on the page. Never delete them.

## 3. Hiding something by hand: `data/trend-hide.json`

Put a slug in `slugs` to hide that trend everywhere. You can also put a raw source key in `keys`:

- a Wikipedia title with underscores, such as `Some_Article`;
- for the India list, include the project, such as `en.wikipedia:Some_Article`;
- a YouTube video ID.

```json
{ "slugs": ["some-trend"], "keys": ["en.wikipedia:Some_Article"] }
```

## 4. Safety rules from Wikidata: `data/trend-wikidata.json`

Every Wikipedia article, in every language, is checked against Wikidata, the shared database behind Wikipedia. An article with no Wikidata item is left out, because we cannot check it.

- **recentDeathDays** (60): a person who died in the last 60 days is left out everywhere.
- **hide**: adult content. Never shown.
- **sensitive**: disasters, accidents, crime, violence, war, epidemics. Left out everywhere.
- **listOnly**: elections, political parties, politicians (and anyone with a party listed). Shown in the full list as plain data only; never in highlights, the game or Trend Calls.
- **categories**: which types and jobs go in which category, for example `"Q11424": "film"` goes in Culture.

Each rule is a Wikidata ID and its English name, for example `"Q8068": "flood"`. Find an ID by searching wikidata.org. **types** match what an article is ("instance of"), including broader types: a "municipal election" counts as an "election". **occupations** match a person's job. Every run checks that each ID still has the name you wrote; a mismatch shows in the run summary.

## 5. The word list (backup): `data/trend-blocklist.json`

Words catch what Wikidata misses, in every language.

- **blocked**: adult content, never shown. **partOfWord** matches inside words (so "porn" catches "Pornhub").
- **sensitive**: deaths, disasters, crime, violence. Left out everywhere.
- **listOnly**: elections and politics words. Full list only.
- **keywords** match whole words in the title.
- **allow**: slugs that a rule caught by mistake. For example, a film called "War 2" is caught by the word "war". Allowed trends show again, unless you also hid them. (Allow does not undo a Wikidata rule; use a category override and tell Claude if Wikidata is wrong.)
- **mainPages**, **namespaces** and **titles**: pages that are not real topics. Each Wikipedia's own namespace names (Talk, User, वार्ता…) are also read from it automatically.

When unsure, add it. It is easier to allow something back than to explain why it showed.

## 6. Categories: `data/trend-categories.json`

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
