// What the Trends pages read, and the choices about what to show. Pages import only this file.
// Data comes from latest.json on the trends-data branch: the deploy checks it out into
// data/trends/ (or set TRENDS_DATA_DIR). Without it the pages say the data is not ready.
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { CategoryId, Trend, TrendsOutput, ListInfo } from './types.ts';
import { CATEGORIES } from './config.ts';
import { LISTS, listInfo } from './sources/index.ts';
import { risingOrder } from './math.ts';
import { safetyOf, type Blocklist, type HideList } from './classify.ts';
import { scorecard, type Call, type CallResult, type Scorecard } from './calls.ts';

export { CATEGORIES };
export type { Trend, ListInfo, CategoryId };

/** Page addresses Trends uses itself, which a trend's slug must never take. */
const RESERVED = new Set(['all', 'methodology', 'game', 'calls', 'csv', 'data']);
export const pageSlug = (t: Pick<Trend, 'slug'>) => (RESERVED.has(t.slug) ? `t-${t.slug}` : t.slug);

export interface SiteData {
  out: TrendsOutput;
  notes: Record<string, string>;
  /** First day each list has data, so charts start there instead of showing empty months. */
  firstDate: Record<string, string>;
}

const root = resolve(import.meta.dirname ?? '.', '../..');
let cached: SiteData | null | undefined;

export function loadSiteData(dir = process.env.TRENDS_DATA_DIR ?? join(root, 'data/trends')): SiteData | null {
  if (cached !== undefined) return cached;
  const file = join(dir, 'latest.json');
  if (!existsSync(file)) return (cached = null);
  const raw: TrendsOutput = JSON.parse(readFileSync(file, 'utf8'));
  const out = recheck(raw, readRules());
  const notesFile = join(root, 'data/trend-notes.json');
  const notes: Record<string, string> = existsSync(notesFile) ? JSON.parse(readFileSync(notesFile, 'utf8')).notes ?? {} : {};
  return (cached = { out, notes, firstDate: firstDates(out) });
}

/** True when the Trends pages show any YouTube list (only once a YOUTUBE_API_KEY secret is set). */
export const usesYouTube = (d: SiteData | null = loadSiteData()) => !!d?.out.trends.some((t) => t.list.startsWith('yt-'));

const readRules = () => ({
  block: JSON.parse(readFileSync(join(root, 'data/trend-blocklist.json'), 'utf8')) as Blocklist,
  hide: JSON.parse(readFileSync(join(root, 'data/trend-hide.json'), 'utf8')) as HideList,
});

/**
 * A second safety check at build time with today's block and hide lists, so a change to those
 * files takes effect on the next build even if latest.json was made with older rules. It can only
 * remove a topic or move it to the full list; it never makes one safer.
 */
export function recheck(out: TrendsOutput, rules: { block: Blocklist; hide: HideList }): TrendsOutput {
  const trends = out.trends.flatMap((t) => {
    if (t.meta?.qid && rules.hide.qids?.includes(t.meta.qid)) return [];
    const v = safetyOf({ slug: t.slug, key: t.key.replace(/^[a-z]{2,3}\.wikipedia:/, ''), title: t.title }, rules.block, rules.hide);
    if (rules.hide.keys.includes(t.key)) return [];
    if (v.safety === 'ok') return [t];
    if (v.safety === 'listOnly') return [t.safety === 'ok' ? { ...t, safety: 'listOnly' as const, safetyReason: v.reason } : t];
    return [];
  });
  return { ...out, trends };
}

export function firstDates(out: TrendsOutput): Record<string, string> {
  const first: Record<string, string> = {};
  for (const t of out.trends) {
    const d = t.series.find((p) => p.value > 0)?.date;
    if (d && (!first[t.list] || d < first[t.list])) first[t.list] = d;
  }
  return first;
}

const rising = (t: Trend) => t.gain > 0 && (t.isNew || (t.growth ?? 0) > 0);

/** Highlights on /trends/: safe items only (never politics), by list and category. */
export function highlights(out: TrendsOutput, list: string, category: CategoryId, limit = 6): Trend[] {
  return out.trends.filter((t) => t.list === list && t.category === category && t.safety === 'ok' && rising(t)).sort(risingOrder).slice(0, limit);
}

/** The full list of one source: every rising item, politics included as plain data. */
export function fullList(out: TrendsOutput, list: string): Trend[] {
  return out.trends.filter((t) => t.list === list && (t.safety === 'ok' || t.safety === 'listOnly') && rising(t)).sort(risingOrder);
}

/** Lists that have rising items, in a fixed order (India first). */
export function listsWithData(out: TrendsOutput): ListInfo[] {
  return LISTS.filter((l) => out.trends.some((t) => t.list === l.id && rising(t)));
}

/** Every trend that gets a page: anything shown in a highlight or the full list. */
export function pageTrends(out: TrendsOutput): Trend[] {
  return listsWithData(out).flatMap((l) => fullList(out, l.id));
}

/** The biggest safe rises on a list, whatever the category. */
export function topOverall(out: TrendsOutput, list: string, limit = 10): Trend[] {
  return out.trends.filter((t) => t.list === list && t.safety === 'ok' && rising(t)).sort(risingOrder).slice(0, limit);
}

/** Other safe items in the same list and category. */
export function related(out: TrendsOutput, t: Trend, limit = 4): Trend[] {
  return highlights(out, t.list, t.category, limit + 1).filter((x) => x.slug !== t.slug).slice(0, limit);
}

export const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? 'Other';
export const info = (list: string): ListInfo => listInfo(list) ?? LISTS[0];

/** The language a title is written in, for lang="" (screen readers and fonts). */
export function langOf(t: Pick<Trend, 'list' | 'key'>): string {
  if (t.list.startsWith('wiki-') && t.list !== 'wiki-in') return t.list.slice(5);
  if (t.list === 'wiki-in') return t.key.split('.')[0] || 'en';
  return 'und';
}

/** Who the numbers come from, for "data from …" stamps. */
export const sourceName = (list: string) => (info(list).source === 'youtube' ? 'YouTube' : 'the Wikimedia Foundation (CC0)');

/** Where the topic lives at the source. */
export const sourceLink = (t: Pick<Trend, 'list' | 'key'>) => info(t.list).linkFor(t.key);

// ---- Numbers and dates, written the Indian way (12,34,567), in tabular figures on the page.
const nf = new Intl.NumberFormat('en-IN');
export const num = (n: number) => nf.format(Math.round(n));
export const growthText = (t: Pick<Trend, 'isNew' | 'growth'>) => (t.isNew ? 'New' : `${(t.growth ?? 0) > 0 ? '+' : ''}${num(t.growth ?? 0)}%`);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 30 December 2026 */
export const longDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
/** 30 Dec */
export const shortDate = (iso: string) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)}`; };

/** The chart's days: from the list's first day of data to its last. 0 inside that range means
 *  "not in the list that day" (below its cut-off), so it is drawn as a gap, never as zero. */
export function chartPoints(t: Trend, first: string | undefined): { date: string; value: number | null }[] {
  return t.series.filter((p) => !first || p.date >= first).map((p) => ({ date: p.date, value: p.value > 0 ? p.value : null }));
}

/** CSV with the source stamped on, as the brief asks. */
export function csvFor(t: Trend, first: string | undefined, pageUrl: string): string {
  const i = info(t.list);
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = chartPoints(t, first).map((p) => `${p.date},${p.value ?? ''}`);
  return [
    `# Source: Shongken Trends, data from ${sourceName(t.list)}`,
    `# ${q(t.title)}: daily ${i.measure}`,
    `# Empty value: not in the list that day (below its cut-off), so the number is not known`,
    `# ${pageUrl}`,
    'date,views',
    ...rows,
    '',
  ].join('\n');
}

/** "Cite this chart" text. */
export function citation(t: Trend, first: string | undefined, lastDate: string, pageUrl: string): string {
  const pts = chartPoints(t, first);
  const from = pts[0]?.date ?? lastDate;
  return `Shongken Trends, “${t.title}”: daily ${info(t.list).measure}, ${longDate(from)} to ${longDate(lastDate)}. Data from ${sourceName(t.list)}. ${pageUrl}`;
}

// ---- Trend Calls and the game (Phase 3)

export interface ShownCall { call: Call; result: CallResult }
export interface CallsData { open: ShownCall[]; done: ShownCall[]; card: Scorecard; withdrawn: number; generatedAt?: string }

/**
 * Aman's calls with the job's results. null when there is no call to show, so the page and its
 * links are not built. TRENDS_CALLS_FILE swaps in sample calls for screenshots and tests only.
 */
export function loadCalls(dir = process.env.TRENDS_DATA_DIR ?? join(root, 'data/trends')): CallsData | null {
  const file = process.env.TRENDS_CALLS_FILE ?? join(root, 'data/trend-calls.json');
  const calls: Call[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).calls ?? [] : [];
  if (!calls.length) return null;
  const saved = join(dir, 'calls.json');
  const got = existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) : { results: [] };
  const byId = new Map<string, CallResult>(got.results.map((r: CallResult) => [r.id, r]));
  // Aman's own verdict shows at once, even before the job has run again.
  const all = calls.map((call) => ({ call, result: call.result ? { id: call.id, status: call.result, by: 'aman' as const } : byId.get(call.id) ?? { id: call.id, status: 'open' as const } }));
  const shown = all.filter((c) => c.result.status !== 'withdrawn');
  if (!shown.length) return null;
  const open = shown.filter((c) => c.result.status === 'open' || c.result.status === 'undecided').sort((a, b) => a.call.check.localeCompare(b.call.check));
  const done = shown.filter((c) => c.result.status === 'right' || c.result.status === 'wrong').sort((a, b) => b.call.check.localeCompare(a.call.check));
  return { open, done, card: scorecard(all.map((c) => c.result)), withdrawn: all.length - shown.length, generatedAt: got.generatedAt };
}

/** Topics for the game: safe, not a place, on Wikipedia in India, with this week's views. */
export function gameItems(out: TrendsOutput): { slug: string; title: string; views: number; cat: string }[] {
  return out.trends.filter((t) => t.list === 'wiki-in' && t.safety === 'ok' && !t.place && t.last7 > 0)
    .map((t) => ({ slug: pageSlug(t), title: t.title, views: t.last7, cat: t.category }));
}
