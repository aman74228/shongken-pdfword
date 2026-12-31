# Shongken Trends data

Collected every day by `.github/workflows/trends.yml` on `main` (06:00 IST). Nothing here is published;
the site will read it from this branch once the Trends pages launch.

- `data/trends/daily/`: one file per day (Wikipedia from Wikimedia, CC0; YouTube rows are deleted after 30 days)
- `data/trends/monthly/`: days older than 13 months, rolled up
- `data/trends/latest.json`: the current trend list
- `data/trends/wikidata-*.json`, `wiki-sites.json`: lookup caches

Do not edit by hand: change the rules in `data/trend-*.json` on `main` instead.
