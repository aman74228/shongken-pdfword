// Review tables for saved data: the rising list as the site would show it, and the items with the
// most extra views that the rules left out, with the reason. Adult titles are not printed.
//   node scripts/trends/review.ts [--list wiki-in] [--limit 30] [--data data/trends]
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openStore, readDays, dailyDates, readFacts, readTypes } from '../../src/trends/store.ts';
import { addDays, risingOrder } from '../../src/trends/math.ts';
import { buildTrends, type Rules } from '../../src/trends/build.ts';
import { CATEGORIES, TREND } from '../../src/trends/config.ts';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const root = resolve(import.meta.dirname, '../..');
const store = openStore(resolve(opt('data', join(root, 'data/trends'))), true);
const rule = (f: string) => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const rules: Rules = { categories: rule('trend-categories.json'), blocklist: rule('trend-blocklist.json'), hide: rule('trend-hide.json'), wikidata: rule('trend-wikidata.json') };
const list = opt('list', 'wiki-in');
const limit = Number(opt('limit', '30'));
const newest = dailyDates(store).at(-1)!;
const days = readDays(store, addDays(newest, -(TREND.chartDays + 2)));
const facts = Object.fromEntries(Object.entries(readFacts(store)).filter(([, f]) => f.qid));
const { out, report } = buildTrends(days, rules, { facts, types: readTypes(store) });
const n = (x: number) => x.toLocaleString('en-IN');
const label = (id: string) => CATEGORIES.find((c) => c.id === id)!.label;

const kept = out.trends.filter((t) => t.list === list && t.gain > 0 && (t.isNew || (t.growth ?? 0) > 0)).sort(risingOrder);
console.log(`## Rising: ${list}, week ending ${out.lastDate[list]} (${report.baseCoverage[list]} of 28 base days)\n`);
console.log('| # | Article | Extra views this week | Views, 7 days | Growth | Days up | Category | Where it may appear |\n|---|---|---|---|---|---|---|---|');
kept.slice(0, limit).forEach((t, i) => console.log(`| ${i + 1} | ${t.title} | ${n(t.gain)} | ${n(t.last7)} | ${t.isNew ? 'New' : `+${t.growth}%`} | ${t.risingDays} | ${label(t.category)} | ${t.safety === 'listOnly' ? `Full list only: ${t.safetyReason}` : 'Anywhere'} |`));

const left = report.dropped.filter((d) => d.list === list && d.kind !== 'volume' && d.gain > 0).sort((a, b) => b.gain - a.gain);
console.log(`\n## Left out: the ${Math.min(limit, left.length)} with the most extra views (of ${left.length})\n`);
console.log('| Article | Extra views this week | Why |\n|---|---|---|');
for (const d of left.slice(0, limit)) console.log(`| ${d.kind === 'adult' ? '(adult title not shown)' : d.title} | ${n(d.gain)} | ${d.why} |`);
const by = (k: string) => report.dropped.filter((d) => d.list === list && d.kind === k).length;
console.log(`\nAll left out on ${list}: ${by('one-day')} rose on one day only, ${by('unchecked')} without a Wikidata item, ${by('sensitive')} sensitive, ${by('adult')} adult, ${by('hidden')} hidden by hand, ${by('volume')} under the minimum views.`);
