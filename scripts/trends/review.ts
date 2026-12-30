// Prints a review table of the rising items in saved data, with every safety flag shown instead
// of applied (adult content is still left out). For checking the rules, never for the site.
//   node scripts/trends/review.ts [--list wiki-in] [--limit 40] [--data data/trends]
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openStore, readDays, dailyDates, readArticleMeta } from '../../src/trends/store.ts';
import { computeList, risingOrder, addDays } from '../../src/trends/math.ts';
import { safetyOf, categorise } from '../../src/trends/classify.ts';
import { slugFor } from '../../src/trends/slug.ts';
import { projectOf, titleOf } from '../../src/trends/sources/wikimedia.ts';
import { CATEGORIES, TREND } from '../../src/trends/config.ts';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const root = resolve(import.meta.dirname, '../..');
const store = openStore(resolve(opt('data', join(root, 'data/trends'))), true);
const rule = (f: string) => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const [cats, block, hide] = [rule('trend-categories.json'), rule('trend-blocklist.json'), rule('trend-hide.json')];
const list = opt('list', 'wiki-in');
const newest = dailyDates(store).at(-1)!;
const ls = computeList(readDays(store, addDays(newest, -(TREND.chartDays + 2))), list)!;
const meta = readArticleMeta(store);
const label = (id: string) => CATEGORIES.find((c) => c.id === id)!.label;

const rows = ls.stats.filter((s) => !s.dropped && s.gain > 0 && (s.isNew || (s.growth ?? 0) > 0)).sort(risingOrder).flatMap((s) => {
  const title = titleOf(list, s.key).replace(/_/g, ' ');
  const am = meta[`${projectOf(list, s.key)}:${titleOf(list, s.key)}`];
  const slug = slugFor(list, s.key, title, am?.qid);
  const facts = { slug, key: s.key, title, wikiCats: am?.cats, desc: am?.desc };
  const safe = safetyOf(facts, block, hide);
  if (safe.safety === 'blocked' || safe.safety === 'hidden') return [];
  const lang = projectOf(list, s.key).split('.')[0];
  const flags = [safe.safety === 'sensitive' ? safe.reason : '', am ? '' : 'no categories', TREND.reviewedLanguages.includes(lang) ? '' : `${lang} not reviewed`].filter(Boolean).join('; ');
  return [{ title, lang, growth: s.isNew ? 'New' : `+${s.growth}%`, last7: s.last7, gain: s.gain, cat: label(categorise(facts, cats)), flags }];
});
console.log(`Rising on ${list}, week ending ${ls.lastDate} (${ls.baseCoverage} of 28 base days). ${rows.length} items; top ${opt('limit', '40')}:\n`);
console.log('| # | Article | Wiki | Growth | Views, 7 days | Extra over a normal week | Category (keywords only) | Flags |\n|---|---|---|---|---|---|---|---|');
rows.slice(0, Number(opt('limit', '40'))).forEach((r, i) => console.log(`| ${i + 1} | ${r.title} | ${r.lang} | ${r.growth} | ${r.last7.toLocaleString('en-IN')} | ${r.gain.toLocaleString('en-IN')} | ${r.cat} | ${r.flags} |`));
