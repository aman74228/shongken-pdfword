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
  /** A one-day spike: one day holds more than this share of the 7-day total… */
  spikeShare: 0.7,
  /** …and the total is under this many times the minimum volume. Such items are ignored. */
  spikeMinMultiple: 5,
  /** Show "sensitive" and "unchecked" items in the plain list? The brief says leave them out when unsure. */
  sensitiveInList: false,
  /** Daily files kept before they are summed into monthly files. */
  keepMonths: 13,
  /** Wikipedia languages whose blocklist words have been checked by someone who reads them.
   *  Articles in other languages stay "unchecked" (kept out) until their words are added. */
  reviewedLanguages: ['en', 'hi'],
};

/** Rows kept per list per day, to keep daily files small. */
export const KEEP_ROWS: Record<string, number> = { 'wiki-in': 500, wiki: 150, yt: 50 };
export const keepRows = (list: string) => KEEP_ROWS[list] ?? KEEP_ROWS[list.split('-')[0]] ?? 100;
export const minVolume = (list: string) => TREND.minVolume[list] ?? TREND.minVolume[list.split('-')[0]] ?? 0;
