// What the Trends pages show: highlights never include politics, the full list does, charts
// show gaps instead of zeros, CSV files carry the source, page addresses never clash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameItems, highlights, topOverall, fullList, pageTrends, pageSlug, chartPoints, csvFor, citation, firstDates, related, growthText, num } from '../../src/trends/site.ts';
import { niceMax, linePath } from '../../src/trends/ui/chart.ts';
import type { Trend, TrendsOutput } from '../../src/trends/types.ts';

const series = (vals: number[]) => vals.map((value, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, value }));
const T = (slug: string, x: Partial<Trend> = {}): Trend => ({
  slug, list: 'wiki-in', key: `en.wikipedia:${slug}`, title: slug, category: 'culture', safety: 'ok',
  last7: 50000, prev28: 40000, growth: 200, gain: 30000, isNew: false, risingDays: 5, rank: 1,
  series: series([0, 0, 100, 0, 300]), ...x,
});
const out: TrendsOutput = {
  generatedAt: '', lastDate: { 'wiki-in': '2026-12-05', 'wiki-hi': '2026-12-05' }, stale: [],
  trends: [
    T('film-a', { gain: 90000 }),
    T('film-b', { gain: 50000 }),
    T('politician', { safety: 'listOnly', gain: 99999, category: 'other' }),
    T('flat', { gain: 0, growth: 0 }),
    T('all', { gain: 10 }),
    T('hindi', { list: 'wiki-hi', key: 'हिंदी', series: series([0, 0, 0, 50, 60]) }),
  ],
};

test('highlights are safe only and ordered by extra views; politics only in the full list', () => {
  assert.deepEqual(highlights(out, 'wiki-in', 'culture').map((t) => t.slug), ['film-a', 'film-b', 'all']);
  assert.ok(!topOverall(out, 'wiki-in').some((t) => t.safety !== 'ok'));
  assert.ok(fullList(out, 'wiki-in').some((t) => t.slug === 'politician'));
  assert.ok(!fullList(out, 'wiki-in').some((t) => t.slug === 'flat'), 'not rising: no row, no page');
  assert.ok(!related(out, out.trends[0]).some((t) => t.safety !== 'ok'));
});

test('every shown item gets a page, and Trends’ own addresses are never taken', () => {
  const slugs = pageTrends(out).map(pageSlug);
  assert.ok(slugs.includes('t-all'));
  assert.ok(!slugs.includes('all'));
  assert.equal(new Set(slugs).size, slugs.length);
});

test('charts start at the list’s first day and show missing days as gaps, never zero', () => {
  const first = firstDates(out);
  assert.equal(first['wiki-in'], '2026-12-03');
  assert.equal(first['wiki-hi'], '2026-12-04');
  const pts = chartPoints(out.trends[0], first['wiki-in']);
  assert.deepEqual(pts.map((p) => p.value), [100, null, 300]);
  assert.equal(linePath([1, null, 3], 100, 10, 4).split('M').length - 1, 2, 'a gap starts a new line');
});

test('CSV and citation carry the source', () => {
  const csv = csvFor(out.trends[0], '2026-12-03', 'https://x/trends/film-a/');
  assert.match(csv, /^# Source: Shongken Trends, data from the Wikimedia Foundation \(CC0\)/);
  assert.match(csv, /daily views on Wikipedia in India/);
  assert.match(csv, /\n2026-12-04,\n/, 'gap is an empty value');
  const cite = citation(out.trends[0], '2026-12-03', '2026-12-05', 'https://x/');
  assert.match(cite, /views on Wikipedia in India, 3 December 2026 to 5 December 2026\. Data from the Wikimedia Foundation/);
  const hi = csvFor(out.trends[5], undefined, 'u');
  assert.match(hi, /Hindi Wikipedia \(readers anywhere\)/, 'language lists never say "in India"');
});

test('numbers: Indian grouping, growth text, round axis steps', () => {
  assert.equal(num(2129800), '21,29,800');
  assert.equal(growthText({ isNew: true, growth: null }), 'New');
  assert.equal(growthText({ isNew: false, growth: 1598 }), '+1,598%');
  assert.equal(niceMax(420000), 600000);
  assert.equal(niceMax(9000), 10000);
  assert.equal(niceMax(0), 4);
});

test('the build re-checks topics with today’s block and hide lists', async () => {
  const { recheck } = await import('../../src/trends/site.ts');
  const { readFileSync } = await import('node:fs');
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url), 'utf8'));
  const rules = { block: read('trend-blocklist.json'), hide: read('trend-hide.json') };
  const mk = (slug: string, title: string, x: Partial<Trend> = {}) => T(slug, { title, key: `en.wikipedia:${title.replace(/ /g, '_')}`, ...x });
  const o = recheck({ ...out, trends: [
    mk('film', 'Some film'),
    mk('bn-q1', 'শিশু যৌনতা', { list: 'wiki-bn', key: 'শিশু_যৌনতা' }),
    mk('matka-gambling', 'Matka gambling'),
    mk('sponsored-top-level-domain', 'Sponsored top-level domain'),
    mk('ta-q1', 'தமிழ் ராக்கர்ஸ்', { meta: { qid: 'Q30641014' } }),
  ] }, rules);
  assert.deepEqual(o.trends.map((t) => t.slug), ['film']);
});

test('places show in highlights but never in the game', () => {
  const o: TrendsOutput = { ...out, trends: [T('cuba', { place: true, category: 'other', gain: 99999 }), T('film-c')] };
  assert.ok(highlights(o, 'wiki-in', 'other').some((t) => t.slug === 'cuba'), 'category highlights');
  assert.ok(topOverall(o, 'wiki-in', 5).some((t) => t.slug === 'cuba'), 'biggest rises');
  assert.deepEqual(gameItems(o).map((g) => g.title), ['film-c']);
});
