// Reading and writing data/trends/. Daily files for 13 months, then monthly totals.
// YouTube rows are removed once older than YouTube's storage limit.
import type { CallResult } from './calls.ts';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { DayFile, TrendsOutput } from './types.ts';
import type { SiteInfo } from './sources/wikimedia.ts';
import type { WdFacts, WdType } from './wikidata.ts';
import { YT_KEEP_DAYS } from './sources/youtube.ts';
import { addDays } from './math.ts';
import { TREND } from './config.ts';

export interface Store {
  dir: string;
  /** When true, nothing is written: every write is recorded in `writes` instead. */
  dryRun: boolean;
  writes: string[];
}

export const openStore = (dir: string, dryRun = false): Store => ({ dir, dryRun, writes: [] });

const readJson = <T>(p: string, fallback: T): T => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);

function write(s: Store, rel: string, data: unknown) {
  s.writes.push(rel);
  if (s.dryRun) return;
  const p = join(s.dir, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  // One row per line keeps git diffs small and readable.
  writeFileSync(p, `${JSON.stringify(data, null, 1)}\n`);
}

function remove(s: Store, rel: string) {
  s.writes.push(`delete ${rel}`);
  if (!s.dryRun) unlinkSync(join(s.dir, rel));
}

export const dailyDates = (s: Store) =>
  existsSync(join(s.dir, 'daily')) ? readdirSync(join(s.dir, 'daily')).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map((f) => f.slice(0, 10)).sort() : [];

export const readDay = (s: Store, date: string): DayFile => readJson(join(s.dir, 'daily', `${date}.json`), { date, fetchedAt: '', lists: [] });

export function readDays(s: Store, since: string): DayFile[] {
  return dailyDates(s).filter((d) => d >= since).map((d) => readDay(s, d));
}

/** Merge new lists into a day's file; a list fetched again replaces the old copy. */
export function saveDay(s: Store, day: DayFile) {
  const old = readDay(s, day.date);
  const lists = [...old.lists.filter((l) => !day.lists.some((n) => n.list === l.list)), ...day.lists].sort((a, b) => a.list.localeCompare(b.list));
  const failed = (day.failed ?? []).filter((f) => !lists.some((l) => l.list === f));
  write(s, `daily/${day.date}.json`, { date: day.date, fetchedAt: day.fetchedAt, lists, ...(failed.length ? { failed } : {}) });
}

const sortKeys = <T>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));

/** Wikidata answers per article ("project:Title"), reused for 30 days. */
export const readFacts = (s: Store): Record<string, WdFacts> => readJson(join(s.dir, 'wikidata-items.json'), {});
export const saveFacts = (s: Store, m: Record<string, WdFacts>) => write(s, 'wikidata-items.json', sortKeys(m));
/** Wikidata type names and parents, reused for 90 days. */
export const readTypes = (s: Store): Record<string, WdType> => readJson(join(s.dir, 'wikidata-types.json'), {});
export const saveTypes = (s: Store, m: Record<string, WdType>) => write(s, 'wikidata-types.json', sortKeys(m));
/** Each Wikipedia's namespace names and main page, reused for 30 days. */
export const readSites = (s: Store): Record<string, SiteInfo> => readJson(join(s.dir, 'wiki-sites.json'), {});
export const saveSites = (s: Store, m: Record<string, SiteInfo>) => write(s, 'wiki-sites.json', sortKeys(m));

export const readLatest = (s: Store): TrendsOutput | null => readJson(join(s.dir, 'latest.json'), null);
export const saveLatest = (s: Store, out: TrendsOutput) => write(s, 'latest.json', out);
/** Trend Call results worked out by the job; pages read them. */
export const readCallResults = (s: Store): CallResult[] => readJson<{ results: CallResult[] }>(join(s.dir, 'calls.json'), { results: [] }).results;
export const saveCallResults = (s: Store, results: CallResult[], at: string) => write(s, 'calls.json', { generatedAt: at, results });

/**
 * Housekeeping, run after each update:
 * - drop YouTube rows older than YT_KEEP_DAYS (YouTube API terms);
 * - sum daily files older than 13 months into monthly/YYYY-MM.json, then delete them.
 */
export function tidy(s: Store, today: string) {
  const ytCutoff = addDays(today, -YT_KEEP_DAYS);
  const monthCutoff = addDays(today, -Math.round(TREND.keepMonths * 30.44));
  for (const date of dailyDates(s)) {
    const day = readDay(s, date);
    if (date < monthCutoff) {
      const month = date.slice(0, 7);
      const rel = `monthly/${month}.json`;
      const m = readJson<{ month: string; days: string[]; lists: Record<string, Record<string, number>> }>(join(s.dir, rel), { month, days: [], lists: {} });
      if (!m.days.includes(date)) {
        m.days.push(date);
        for (const l of day.lists) {
          if (l.list.startsWith('yt')) continue;
          const t = (m.lists[l.list] ??= {});
          for (const r of l.rows) t[r.key] = (t[r.key] ?? 0) + r.value;
        }
        m.days.sort();
        write(s, rel, m);
      }
      remove(s, `daily/${date}.json`);
      continue;
    }
    if (date < ytCutoff && day.lists.some((l) => l.list.startsWith('yt'))) {
      write(s, `daily/${date}.json`, { ...day, lists: day.lists.filter((l) => !l.list.startsWith('yt')) });
    }
  }
}
