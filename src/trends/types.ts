// Shared shapes for Shongken Trends. Pages read only these, so a new source (Google Trends later)
// plugs in by returning the same shapes; no page has to change.

export type CategoryId = 'ai-tech' | 'money' | 'jobs-exams' | 'culture' | 'sport' | 'shopping' | 'other';

/** One list a source publishes for one day, e.g. "most viewed from India on Wikipedia". */
export interface DayList {
  /** Stable id of the list, e.g. "wiki-in" or "wiki-hi" or "yt-in". */
  list: string;
  /** Entries in rank order. Keys are stable within the list (an article title, a video id). */
  rows: DayRow[];
}

export interface DayRow {
  key: string;
  /** What the source counted that day (views, or the ceiling of a privacy bucket for wiki-in). */
  value: number;
  /** Extra fields kept only where a page needs them (project, channel, thumbnail). */
  meta?: Record<string, string>;
}

/** Everything fetched for one date (UTC calendar day of the data, not of the fetch). */
export interface DayFile {
  date: string; // YYYY-MM-DD
  fetchedAt: string;
  lists: DayList[];
  /** Lists that failed when this day was fetched; the next run tries the day again. */
  failed?: string[];
}

/** How a list must be described. Pages use these words, never their own (rule 1). */
export interface ListInfo {
  id: string;
  source: 'wikipedia' | 'youtube';
  /** Plain description of what was measured, used in headings and the methodology page. */
  measure: string;
  /** Short badge text. */
  badge: string;
  /** Licence and attribution line. */
  credit: string;
  /** Link for the item, built from its key. */
  linkFor: (key: string, meta?: Record<string, string>) => string;
  /** Days of raw data we may keep (YouTube terms limit this). */
  keepDays: number;
}

/** unchecked: we could not read its Wikipedia categories yet, so we cannot tell if it is about a
 *  death, a disaster or an election. Treated like sensitive until the categories arrive. */
export type Safety = 'ok' | 'sensitive' | 'unchecked' | 'blocked';

/** A computed trend, the unit every page shows. */
export interface Trend {
  slug: string;
  list: string;
  key: string;
  title: string;
  category: CategoryId;
  /** ok: may appear anywhere. sensitive: kept out of highlights, the game and Trend Calls,
   *  and out of the plain list too unless the config allows it. blocked/hidden never appear. */
  safety: Safety;
  safetyReason?: string;
  /** Sum over the last 7 days. */
  last7: number;
  /** Sum over the 28 days before those. */
  prev28: number;
  /** Change in the daily average, in percent. For Wikipedia lists it is a lower bound, because a
   *  day below the list's cut-off counts as the cut-off. null when "New" or history is short. */
  growth: number | null;
  /** Extra views this week over a normal week. "Rising" lists are ordered by this. */
  gain: number;
  isNew: boolean;
  /** Position by last7 within its list (1 = most). */
  rank: number;
  /** Daily values for the chart, oldest first, 0 where the item was not in the list that day. */
  series: { date: string; value: number }[];
  meta?: Record<string, string>;
}

export interface TrendsOutput {
  generatedAt: string;
  /** Last date that has data, per list. */
  lastDate: Record<string, string>;
  /** Lists that failed today and kept older data. */
  stale: string[];
  trends: Trend[];
}
