// Run: npm run test:trends
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeList, dateRange, addDays, risingOrder, indexDays } from '../../src/trends/math.ts';
import type { DayFile } from '../../src/trends/types.ts';

const END = '2026-12-28';
/** 35 days of one list; f(i) gives a key's value on day i (0 = oldest), undefined = not listed. */
function days(list: string, series: Record<string, (i: number) => number | undefined>, n = 35): DayFile[] {
  return dateRange(END, n).map((date, i) => ({
    date, fetchedAt: '',
    lists: [{ list, rows: Object.entries(series).flatMap(([key, f]) => (f(i) === undefined ? [] : [{ key, value: f(i)! }])) }],
  }));
}
const isRecent = (i: number, n = 35) => i >= n - 7;

test('growth compares daily averages: last 7 days against the 28 before', () => {
  const ls = computeList(days('wiki-in', { A: (i) => (isRecent(i) ? 30000 : 10000) }), 'wiki-in')!;
  const a = ls.stats[0];
  assert.equal(a.last7, 210000);
  assert.equal(a.prev28, 280000);
  assert.equal(a.growth, 200);
  assert.equal(a.isNew, false);
  assert.equal(ls.baseCoverage, 28);
});

test('falling items get negative growth', () => {
  const a = computeList(days('wiki-in', { A: (i) => (isRecent(i) ? 20000 : 40000) }), 'wiki-in')!.stats[0];
  assert.equal(a.growth, -50);
});

test('"New" when the item was absent from every earlier day', () => {
  const a = computeList(days('wiki-in', { A: (i) => (isRecent(i) ? 30000 : undefined), B: () => 50000 }), 'wiki-in')!.stats.find((s) => s.key === 'A')!;
  assert.equal(a.isNew, true);
  assert.equal(a.growth, null);
});

test('no growth and no "New" while history is too short', () => {
  const ls = computeList(days('wiki-in', { A: () => 30000 }, 10), 'wiki-in')!;
  assert.equal(ls.baseCoverage, 3);
  assert.equal(ls.stats[0].growth, null);
  assert.equal(ls.stats[0].isNew, false);
});

test('items under the minimum volume are dropped', () => {
  const a = computeList(days('wiki-in', { A: () => 1000 }), 'wiki-in')!.stats[0];
  assert.equal(a.dropped, 'low-volume');
});

test('a rise must last at least 2 days; a one-day jump is dropped', () => {
  const one = computeList(days('wiki-in', { A: (i) => (i === 33 ? 500000 : 3000), F: () => 2000 }), 'wiki-in')!.stats.find((s) => s.key === 'A')!;
  assert.equal(one.risingDays, 1);
  assert.equal(one.dropped, 'one-day');
  const two = computeList(days('wiki-in', { A: (i) => (i >= 33 ? 250000 : 3000), F: () => 2000 }), 'wiki-in')!.stats.find((s) => s.key === 'A')!;
  assert.equal(two.risingDays, 2);
  assert.equal(two.dropped, undefined);
});

test('rank is by 7-day total within the list', () => {
  const ls = computeList(days('wiki-in', { A: () => 30000, B: () => 90000, C: () => 60000 }), 'wiki-in')!;
  assert.deepEqual(ls.stats.map((s) => [s.key, s.rank]), [['B', 1], ['C', 2], ['A', 3]]);
});

test('chart series covers 90 days with zeros where the item was not listed', () => {
  const a = computeList(days('wiki-in', { A: () => 30000 }), 'wiki-in')!.stats[0];
  assert.equal(a.series.length, 90);
  assert.equal(a.series.at(-1)!.date, END);
  assert.equal(a.series[0].date, addDays(END, -89));
  assert.equal(a.series[0].value, 0);
  assert.equal(a.series.at(-1)!.value, 30000);
});

test('YouTube lifetime views become views gained per day', () => {
  const d = days('yt-in', { v1: (i) => 1000 + i * 100 }, 3);
  const g = indexDays(d).get('yt-in')!;
  assert.deepEqual([...g.values()].map((m) => m.get('v1')), [0, 100, 100]);
});

test('rising order: most extra views over a normal week first', () => {
  const ls = computeList(days('wiki-in', {
    Big: (i) => (isRecent(i) ? 300000 : 100000), // +200%, 1,400,000 extra
    Small: (i) => (isRecent(i) ? 30000 : 3000),  // +900%, but only 189,000 extra
    Fresh: (i) => (isRecent(i) ? 50000 : undefined), // New
    Floor: () => 2000,
  }), 'wiki-in')!;
  const order = ls.stats.filter((s) => !s.dropped && s.gain > 0).sort(risingOrder).map((s) => s.key);
  assert.deepEqual(order, ['Big', 'Fresh', 'Small']);
  assert.equal(ls.stats.find((s) => s.key === 'Big')!.gain, 1400000);
});

test('a day below the list cut-off counts as the cut-off, so growth is never inflated', () => {
  // A sits below the cut-off (filler F at 20000) for the whole base window, then rises to 60000.
  const ls = computeList(days('wiki-in', { A: (i) => (isRecent(i) ? 60000 : undefined), F: () => 20000 }), 'wiki-in')!;
  const a = ls.stats.find((s) => s.key === 'A')!;
  assert.equal(a.isNew, true);
  assert.equal(a.prev28, 0);
  // Growth is only computed for items seen before; seen once in the base at 25000, absent days count as 20000.
  const ls2 = computeList(days('wiki-in', { A: (i) => (isRecent(i) ? 60000 : i === 0 ? 25000 : undefined), F: () => 20000 }), 'wiki-in')!;
  const a2 = ls2.stats.find((s) => s.key === 'A')!;
  assert.equal(a2.growth, Math.round((60000 / ((25000 + 27 * 20000) / 28) - 1) * 100));
});
