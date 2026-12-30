// Daily Shongken Trends update. Run by .github/workflows/trends.yml at 06:00 IST.
//
//   node scripts/trends/update.ts                  fetch, compute, write data/trends/
//   node scripts/trends/update.ts --dry-run        the same, but write nothing; print what would change
//   node scripts/trends/update.ts --fixtures DIR   use saved API responses instead of the network
//   options: --today YYYY-MM-DD  --backfill DAYS (default 40)  --data DIR (default data/trends)
//            --offline (no network: recompute from saved data)
//            --pause MS between requests (default 1100)  --only wiki-in,wiki-hi (fetch just these lists)
//
// If a source fails, its older data stays and the pages keep showing it with its real date.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { makeHttp, type Fetcher } from '../../src/trends/http.ts';
import { fetchWikiDay, fetchArticleMeta, projectOf, titleOf, WIKI_LISTS, type ArticleMeta } from '../../src/trends/sources/wikimedia.ts';
import { fetchYouTubeDay } from '../../src/trends/sources/youtube.ts';
import { openStore, readDays, readDay, saveDay, dailyDates, readArticleMeta, saveArticleMeta, readLatest, saveLatest, tidy } from '../../src/trends/store.ts';
import { buildTrends, topRising, type Rules } from '../../src/trends/build.ts';
import { computeList, addDays, dateRange } from '../../src/trends/math.ts';
import { CATEGORIES, TREND } from '../../src/trends/config.ts';
import { SITE_URL, BASE_PATH } from '../../site.config.mjs';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

const root = resolve(import.meta.dirname, '../..');
const dryRun = flag('dry-run');
const dataDir = resolve(opt('data') ?? join(root, 'data/trends'));
const fixtures = opt('fixtures');
const today = opt('today') ?? new Date().toISOString().slice(0, 10);
const backfill = Number(opt('backfill') ?? 40);
const log = (m: string) => console.log(m);

const readRule = <T>(f: string): T => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const rules: Rules = {
  categories: readRule('trend-categories.json'),
  blocklist: readRule('trend-blocklist.json'),
  hide: readRule('trend-hide.json'),
};

/** Saved responses for tests and dry runs: file names follow the request, see tests/trends/README. */
function fixtureFetcher(dir: string): Fetcher {
  const file = (u: URL) => {
    let m = u.pathname.match(/top-per-country\/IN\/all-access\/(\d{4})\/(\d\d)\/(\d\d)/);
    if (m) return `wiki-in-${m[1]}-${m[2]}-${m[3]}.json`;
    m = u.pathname.match(/\/top\/(\w+)\.wikipedia\/all-access\/(\d{4})\/(\d\d)\/(\d\d)/);
    if (m) return `wiki-${m[1]}-${m[2]}-${m[3]}-${m[4]}.json`;
    if (u.pathname.endsWith('/w/api.php')) return `meta-${u.hostname.replace('.org', '')}.json`;
    if (u.hostname === 'www.googleapis.com') return `yt-in${u.searchParams.get('videoCategoryId') ? `-${u.searchParams.get('videoCategoryId')}` : ''}.json`;
    return '';
  };
  return async (url) => {
    const u = new URL(url);
    const p = join(dir, file(u));
    if (!file(u) || !existsSync(p)) return { status: 404, json: async () => null };
    const body = JSON.parse(readFileSync(p, 'utf8'));
    if (u.pathname.endsWith('/w/api.php')) {
      // One file holds every page for that wiki; answer only the titles asked for.
      const asked = new Set((u.searchParams.get('titles') ?? '').split('|'));
      return { status: 200, json: async () => ({ query: { pages: body.pages.filter((p: any) => asked.has(p.title)) } }) };
    }
    return { status: 200, json: async () => body };
  };
}

const userAgent = `ShongkenTrends/1.0 (${SITE_URL}${BASE_PATH}trends/methodology/; contact: ${SITE_URL}${BASE_PATH}contact/)`;
const http = makeHttp({ userAgent, fetcher: fixtures ? fixtureFetcher(resolve(fixtures)) : undefined, log, pauseMs: Number(opt('pause') ?? 1100) });
const store = openStore(dataDir, dryRun);
const failed = new Set<string>();
const memory = new Map<string, import('../../src/trends/types.ts').DayFile>();

// 1. Wikipedia: every day in the window that has no Wikipedia data yet, oldest first.
//    Wikimedia publishes a day's numbers some hours after it ends, so a 404 just means "not yet".
const have = new Set(dailyDates(store).filter((d) => { const day = readDay(store, d); return day.lists.some((l) => l.list === 'wiki-in') && !day.failed?.length; }));
const wanted = flag('offline') ? [] : dateRange(addDays(today, -1), backfill).filter((d) => !have.has(d));
log(`Wikipedia: ${wanted.length} day(s) to fetch`);
const fetchedDays: string[] = [];
for (const date of wanted) {
  const { lists, failed: f } = await fetchWikiDay(http, date, rules.blocklist, opt('only')?.split(','));
  f.forEach((x) => failed.add(x));
  // Lists skipped with --only count as not fetched yet, so a later full run fills them in.
  const skipped = opt('only') ? WIKI_LISTS.map((l) => l.id).filter((id) => !opt('only')!.split(',').includes(id)) : [];
  if (lists.length || f.length) saveDay(store, { date, fetchedAt: new Date().toISOString(), lists, failed: [...f, ...skipped] });
  if (lists.length) fetchedDays.push(date);
  // In a dry run nothing is saved, so keep the day in memory for the summary.
  if (dryRun && lists.length) memory.set(date, { date, fetchedAt: '', lists });
}

// 2. YouTube: one snapshot per run, filed under today's date. Skipped without a key.
const yt = flag('offline') ? { lists: [], failed: [], skipped: true } : await fetchYouTubeDay(http, process.env.YOUTUBE_API_KEY || undefined);
if (yt.skipped) log('YouTube: skipped (no YOUTUBE_API_KEY)');
yt.failed.forEach((x) => failed.add(x));
if (yt.lists.length) {
  saveDay(store, { date: today, fetchedAt: new Date().toISOString(), lists: yt.lists });
  if (dryRun) memory.set(today, { ...(memory.get(today) ?? { date: today, fetchedAt: '', lists: [] }), lists: [...(memory.get(today)?.lists ?? []), ...yt.lists] });
}

// 3. Read the window back (plus anything held in memory during a dry run). The window ends at
//    the newest data we have, not at today, so a source that is down for days changes nothing.
const newest = [...dailyDates(store), ...memory.keys()].sort().at(-1) ?? today;
const since = addDays(newest, -(TREND.chartDays + 2));
const days = readDays(store, since);
for (const [date, d] of memory) {
  const i = days.findIndex((x) => x.date === date);
  if (i >= 0) days[i] = { ...days[i], lists: [...days[i].lists.filter((l) => !d.lists.some((n) => n.list === l.list)), ...d.lists] };
  else days.push(d);
}
days.sort((a, b) => a.date.localeCompare(b.date));

// 4. Categories and descriptions for Wikipedia articles that might be shown (cached for 30 days).
const metaCache = readArticleMeta(store);
const need = new Map<string, string[]>();
for (const list of new Set(days.flatMap((d) => d.lists.map((l) => l.list)))) {
  if (list.startsWith('yt')) continue;
  const ls = computeList(days, list);
  for (const s of ls?.stats ?? []) {
    if (s.dropped) continue;
    const project = projectOf(list, s.key);
    const title = titleOf(list, s.key);
    const cached = metaCache[`${project}:${title}`];
    if (cached && cached.checked >= addDays(today, -30)) continue;
    (need.get(project) ?? need.set(project, []).get(project)!).push(title);
  }
}
let metaCount = 0;
for (const [project, titles] of flag('offline') ? [] : need) {
  const batch = [...new Set(titles)].slice(0, 400);
  try {
    const got = await fetchArticleMeta(http, project, batch, today);
    for (const [t, m] of Object.entries(got)) { metaCache[`${project}:${t}`] = m as ArticleMeta; metaCount++; }
  } catch (e) {
    log(`Categories for ${project}: ${(e as Error).message}`);
  }
}
if (metaCount) saveArticleMeta(store, metaCache);

// 5. Compute. Never replace good data with an empty list.
const previous = readLatest(store);
const { out, report } = buildTrends(days, rules, metaCache, new Date().toISOString(), [...failed]);
// Keep the previous file only when there is no data at all. If the data is there but today's
// rules leave nothing to show, that is the honest result, and old items must not come back.
if (days.length === 0 && previous) {
  log('No data at all: keeping the previous latest.json');
  saveLatest(store, { ...previous, stale: [...new Set([...previous.stale, ...failed])] });
} else if (days.length) {
  saveLatest(store, out);
}
tidy(store, today);

// 6. Summary for the log and the GitHub Actions run page.
const lines: string[] = [];
lines.push(`# Shongken Trends update ${today}${dryRun ? ' (dry run: nothing written)' : ''}`);
lines.push(`Requests: ${http.requests}. Days fetched: ${fetchedDays.length ? `${fetchedDays[0]} to ${fetchedDays.at(-1)}` : 'none'}. Failed lists: ${[...failed].join(', ') || 'none'}.`);
lines.push(`Last data date: ${Object.entries(out.lastDate).map(([l, d]) => `${l} ${d}`).join(', ') || 'none'}`);
lines.push(`History in the 28-day base window: ${Object.entries(report.baseCoverage).map(([l, n]) => `${l} ${n}d`).join(', ')}`);
lines.push(`Trends: ${out.trends.length} kept, ${report.dropped.length} left out (${['low-volume', 'spike'].map((w) => `${report.dropped.filter((d) => d.why === w).length} ${w}`).join(', ')}, ${report.dropped.filter((d) => !['low-volume', 'spike'].includes(d.why)).length} by safety rules).`);
for (const c of CATEGORIES) {
  const top = topRising(out, { category: c.id, limit: 5 });
  if (!top.length) continue;
  lines.push(`\n## ${c.label}`);
  for (const t of top) lines.push(`- ${t.title} [${t.list}] ${t.isNew ? 'New' : `${t.growth! > 0 ? '+' : ''}${t.growth}%`}, ${t.last7.toLocaleString('en-IN')} in 7 days`);
}
if (dryRun) lines.push(`\nWould write: ${store.writes.length ? store.writes.join(', ') : 'nothing'}`);
const text = lines.join('\n');
console.log(`\n${text}`);
if (process.env.GITHUB_STEP_SUMMARY && !dryRun) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
if (flag('report')) appendFileSync(opt('report')!, `${JSON.stringify({ out, report }, null, 1)}\n`);
