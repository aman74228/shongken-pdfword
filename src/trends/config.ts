// Tunable numbers for Shongken Trends, in one place.
import type { CategoryId } from './types.ts';

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'ai-tech', label: 'AI and tech' },
  { id: 'money', label: 'Money and economy' },
  { id: 'jobs-exams', label: 'Jobs and exams' },
  { id: 'culture', label: 'Culture and entertainment' },
  { id: 'sport', label: 'Sport' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'other', label: 'Other' },
];

export const TREND = {
  /** Window we call "this week". */
  recentDays: 7,
  /** Window we compare against, right before it. */
  baseDays: 28,
  /** Days of daily data a chart shows. */
  chartDays: 90,
  /** An item needs at least this much in the last 7 days to be listed (per list). */
  minVolume: { 'wiki-in': 20000, wiki: 3000, yt: 0 } as Record<string, number>,
  /** A rise must last: at least this many of the last 7 days above the item's normal level… */
  minRisingDays: 2,
  /** …where "above" means more than this many times its normal daily views. */
  risingFactor: 1.5,
  /** Days a Wikidata answer is reused before it is checked again. */
  wikidataDays: 30,
  /** Daily files kept before they are summed into monthly files. */
  keepMonths: 13,
};

/** Rows kept per list per day, to keep daily files small. */
export const KEEP_ROWS: Record<string, number> = { 'wiki-in': 500, wiki: 150, yt: 50 };
export const keepRows = (list: string) => KEEP_ROWS[list] ?? KEEP_ROWS[list.split('-')[0]] ?? 100;
export const minVolume = (list: string) => TREND.minVolume[list] ?? TREND.minVolume[list.split('-')[0]] ?? 0;
