// What counts as rising: the daily average over the last 7 days against the 28 days before.
// Pure functions, no I/O, so tests can feed saved sample data.
import type { DayFile } from './types.ts';
import { TREND, minVolume } from './config.ts';

export interface Stat {
  list: string;
  key: string;
  last7: number;
  prev28: number;
  growth: number | null;
  isNew: boolean;
  rank: number;
  series: { date: string; value: number }[];
  meta?: Record<string, string>;
  /** Why it was left out, when it was. */
  dropped?: 'low-volume' | 'spike' | 'not-recent';
}

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const dateRange = (end: string, days: number) => Array.from({ length: days }, (_, i) => addDays(end, i - days + 1));

/** Per list: date → (key → value). YouTube lifetime views become views gained since the day before. */
export function indexDays(days: DayFile[]): Map<string, Map<string, Map<string, number>>> {
  const byList = new Map<string, Map<string, Map<string, number>>>();
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const l of d.lists) {
      const dates = byList.get(l.list) ?? byList.set(l.list, new Map()).get(l.list)!;
      dates.set(d.date, new Map(l.rows.map((r) => [r.key, r.value])));
    }
  }
  for (const [list, dates] of byList) {
    if (!list.startsWith('yt')) continue;
    const gained = new Map<string, Map<string, number>>();
    for (const [date, rows] of dates) {
      const prev = dates.get(addDays(date, -1));
      gained.set(date, new Map([...rows].map(([k, v]) => [k, prev?.has(k) ? Math.max(0, v - prev.get(k)!) : 0])));
    }
    byList.set(list, gained);
  }
  return byList;
}

/** Latest row meta per key (titles, thumbnails) for a list. */
function latestMeta(days: DayFile[], list: string) {
  const m = new Map<string, Record<string, string>>();
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date)))
    for (const l of d.lists) if (l.list === list) for (const r of l.rows) if (r.meta) m.set(r.key, r.meta);
  return m;
}

export interface ListStats {
  list: string;
  lastDate: string;
  /** Days with data in the 28-day base window. Under 7 means growth is not shown yet. */
  baseCoverage: number;
  stats: Stat[];
}

export function computeList(days: DayFile[], list: string, endDate?: string): ListStats | null {
  const all = indexDays(days).get(list);
  if (!all || all.size === 0) return null;
  const lastDate = endDate ?? [...all.keys()].sort().at(-1)!;
  const recent = dateRange(lastDate, TREND.recentDays).filter((d) => all.has(d));
  const base = dateRange(addDays(lastDate, -TREND.recentDays), TREND.baseDays).filter((d) => all.has(d));
  const chart = dateRange(lastDate, TREND.chartDays);
  const enoughBase = base.length >= 7;
  const keys = new Set<string>();
  for (const d of recent) for (const k of all.get(d)!.keys()) keys.add(k);
  const meta = latestMeta(days, list);
  const min = minVolume(list);

  const stats: Stat[] = [...keys].map((key) => {
    const vals = recent.map((d) => all.get(d)!.get(key) ?? 0);
    const last7 = vals.reduce((a, b) => a + b, 0);
    const prev28 = base.reduce((a, d) => a + (all.get(d)!.get(key) ?? 0), 0);
    const seenBefore = base.some((d) => all.get(d)!.has(key));
    const isNew = enoughBase && !seenBefore;
    let growth: number | null = null;
    if (enoughBase && seenBefore && prev28 > 0) {
      const avgNow = last7 / recent.length;
      const avgBefore = prev28 / base.length;
      growth = Math.round((avgNow / avgBefore - 1) * 100);
    }
    const s: Stat = {
      list, key, last7, prev28, growth, isNew, rank: 0,
      series: chart.map((date) => ({ date, value: all.get(date)?.get(key) ?? 0 })),
      meta: meta.get(key),
    };
    if (last7 < min) s.dropped = 'low-volume';
    else if (Math.max(...vals) > TREND.spikeShare * last7 && last7 < TREND.spikeMinMultiple * min && recent.length > 1) s.dropped = 'spike';
    return s;
  });
  stats.sort((a, b) => b.last7 - a.last7 || a.key.localeCompare(b.key));
  stats.forEach((s, i) => (s.rank = i + 1));
  return { list, lastDate, baseCoverage: base.length, stats };
}

/** Order for "rising": New first by volume, then by growth, then by volume. */
export function risingOrder<T extends { isNew: boolean; growth: number | null; last7: number }>(a: T, b: T): number {
  if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
  const ga = a.growth ?? -Infinity;
  const gb = b.growth ?? -Infinity;
  return gb - ga || b.last7 - a.last7;
}
