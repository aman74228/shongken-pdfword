// Daily Shongken Trends update. Run by .github/workflows/trends.yml at 06:00 IST.
//
//   node scripts/trends/update.ts                  fetch, compute, write the data folder
//   node scripts/trends/update.ts --dry-run        the same, but write nothing; print what would change
//   node scripts/trends/update.ts --fixtures DIR   use saved API responses instead of the network
//   --offline                 no network: recompute from saved data
//   --data DIR                data folder (default data/trends; the workflow uses the trends-data branch)
//   --today YYYY-MM-DD  --backfill DAYS (default 40)  --pause MS (default 1100)
//   --only wiki-in,wiki-hi    fetch just these Wikipedia lists (the rest are fetched on a later run)
//   --report FILE             also write the full result and the list of left-out items as JSON
//
// Secrets, read from the environment only: WIKIMEDIA_TOKEN (optional, higher Wikimedia limits),
// YOUTUBE_API_KEY (optional; YouTube is skipped without it). Neither is ever printed.
import { readFileSync, existsSync, appendFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { makeHttp, type Fetcher } from '../../src/trends/http.ts';
import { fetchWikiDay, fetchSiteInfo, cleanList, projectOf, titleOf, WIKI_LISTS, type SiteInfo } from '../../src/trends/sources/wikimedia.ts';
import { fetchYouTubeDay } from '../../src/trends/sources/youtube.ts';
import { fetchDeathCats } from '../../src/trends/deaths.ts';
import { fetchFactsByTitle, fetchTypes, missingTypes, ruleIds, FACTS_VERSION, type WdFacts } from '../../src/trends/wikidata.ts';
import { openStore, readDays, readDay, saveDay, dailyDates, readFacts, saveFacts, readTypes, saveTypes, readSites, saveSites, readLatest, saveLatest, readCallResults, saveCallResults, tidy } from '../../src/trends/store.ts';
import { judgeCall, checkCalls, callKeys, type Call, type CallResult } from '../../src/trends/calls.ts';
import { buildTrends, topRising, type Rules } from '../../src/trends/build.ts';
import { computeList, addDays, dateRange } from '../../src/trends/math.ts';
import { CATEGORIES, TREND } from '../../src/trends/config.ts';
import type { DayFile } from '../../src/trends/types.ts';
import { SITE_URL, BASE_PATH } from '../../site.config.mjs';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

const root = resolve(import.meta.dirname, '../..');
const dryRun = flag('dry-run');
const offline = flag('offline');
const dataDir = resolve(opt('data') ?? join(root, 'data/trends'));
const fixtures = opt('fixtures');
const today = opt('today') ?? new Date().toISOString().slice(0, 10);
const backfill = Number(opt('backfill') ?? 40);
const only = opt('only')?.split(',');
const log = (m: string) => console.log(m);

const readRule = <T>(f: string): T => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const rules: Rules = {
  categories: readRule('trend-categories.json'),
  blocklist: readRule('trend-blocklist.json'),
  hide: readRule('trend-hide.json'),
  wikidata: readRule('trend-wikidata.json'),
};

/** Saved responses for tests and dry runs. File names follow the request; see make-fixtures.ts. */
function fixtureFetcher(dir: string): Fetcher {
  const read = (f: string) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : undefined);
  const ok = (body: unknown) => ({ status: 200, json: async () => body });
  const missing = { status: 404, json: async () => null };
  return async (url) => {
    const u = new URL(url);
    let m = u.pathname.match(/top-per-country\/IN\/all-access\/(\d{4})\/(\d\d)\/(\d\d)/);
    if (m) { const b = read(`wiki-in-${m[1]}-${m[2]}-${m[3]}.json`); return b ? ok(b) : missing; }
    m = u.pathname.match(/\/top\/(\w+)\.wikipedia\/all-access\/(\d{4})\/(\d\d)\/(\d\d)/);
    if (m) { const b = read(`wiki-${m[1]}-${m[2]}-${m[3]}-${m[4]}.json`); return b ? ok(b) : missing; }
    if (u.pathname.endsWith('/w/api.php') && u.searchParams.get('meta') === 'siteinfo') { const b = read(`site-${u.hostname.replace('.org', '')}.json`); return b ? ok(b) : missing; }
    if (u.hostname === 'en.wikipedia.org' && u.searchParams.get('prop') === 'categories') {
      const all = read('death-cats.json');
      if (!all) return missing;
      const asked = (u.searchParams.get('titles') ?? '').split('|');
      return ok({ query: { pages: asked.map((t) => ({ title: t, ...(all[t] ? { categories: [all[t]] } : {}) })) } });
    }
    if (u.hostname === 'www.wikidata.org') {
      const all = read('wikidata.json');
      if (!all) return missing;
      const site = u.searchParams.get('sites');
      if (site) {
        const asked = new Set((u.searchParams.get('titles') ?? '').split('|'));
        return ok({ entities: Object.fromEntries(Object.entries<any>(all.entities).filter(([, e]) => asked.has(e.sitelinks?.[site]?.title))) });
      }
      const asked = new Set((u.searchParams.get('ids') ?? '').split('|'));
      return ok({ entities: Object.fromEntries(Object.entries<any>(all.entities).filter(([id]) => asked.has(id))) });
    }
    if (u.hostname === 'www.googleapis.com') { const b = read(`yt-in${u.searchParams.get('videoCategoryId') ? `-${u.searchParams.get('videoCategoryId')}` : ''}.json`); return b ? ok(b) : missing; }
    return missing;
  };
}

const token = process.env.WIKIMEDIA_TOKEN || undefined;
const wikimediaHost = (url: string) => /^https:\/\/([a-z-]+\.wikipedia\.org|wikimedia\.org|www\.wikidata\.org)\//.test(url);
const userAgent = `ShongkenTrends/1.0 (${SITE_URL}${BASE_PATH}trends/methodology/; contact: ${SITE_URL}${BASE_PATH}contact/)`;
const http = makeHttp({
  userAgent, log,
  fetcher: fixtures ? fixtureFetcher(resolve(fixtures)) : undefined,
  pauseMs: Number(opt('pause') ?? 1100),
  authFor: (url) => (token && wikimediaHost(url) ? { Authorization: `Bearer ${token}` } : undefined),
});
const store = openStore(dataDir, dryRun);
const failed = new Set<string>();
const memory = new Map<string, DayFile>();
const notes: string[] = [];
const fresh = (checked: string | undefined, days: number) => !!checked && checked >= addDays(today, -days);

log(`Wikimedia token: ${token ? 'yes' : 'no'}. YouTube key: ${process.env.YOUTUBE_API_KEY ? 'yes' : 'no'}.`);

// 1. Each Wikipedia's namespace names and main page, so non-articles are dropped in every language.
const sites: Record<string, SiteInfo> = readSites(store);
let sitesChanged = false;
async function ensureSites(projects: Iterable<string>) {
  for (const p of projects) {
    if (offline || fresh(sites[p]?.checked, 30)) continue;
    try { const si = await fetchSiteInfo(http, p, today); if (si) { sites[p] = si; sitesChanged = true; } }
    catch (e) { notes.push(`Namespaces for ${p}: ${(e as Error).message}`); }
  }
}

// 2. Wikipedia: every day in the window without complete data, oldest first.
//    Wikimedia publishes a day some hours after it ends, so a 404 just means "not yet".
// A day is complete when every Wikipedia list is in it (an early run may have fetched India only).
const wikiIds = WIKI_LISTS.map((l) => l.id).filter((id) => !only || only.includes(id));
const have = new Set(dailyDates(store).filter((d) => { const day = readDay(store, d); return wikiIds.every((id) => day.lists.some((l) => l.list === id)) && !day.failed?.length; }));
const wanted = offline ? [] : dateRange(addDays(today, -1), backfill).filter((d) => !have.has(d));
log(`Wikipedia: ${wanted.length} day(s) to fetch`);
const fetchedDays: string[] = [];
for (const date of wanted) {
  const { lists: raw, failed: f } = await fetchWikiDay(http, date, only);
  f.forEach((x) => failed.add(x));
  await ensureSites(new Set(raw.flatMap((l) => l.rows.map((r) => projectOf(l.list, r.key)))));
  const lists = raw.map((l) => cleanList(l, sites, rules.blocklist));
  // Lists skipped with --only count as not fetched yet, so a later full run fills them in.
  const skipped = only ? WIKI_LISTS.map((l) => l.id).filter((id) => !only.includes(id)) : [];
  const day: DayFile = { date, fetchedAt: new Date().toISOString(), lists, failed: [...f, ...skipped] };
  if (lists.length || f.length) saveDay(store, day);
  if (lists.length) fetchedDays.push(date);
  if (dryRun && lists.length) memory.set(date, day);
}

// 3. YouTube: one snapshot per run, filed under today's date. Skipped without a key.
const yt = offline ? { lists: [], failed: [], skipped: true } : await fetchYouTubeDay(http, process.env.YOUTUBE_API_KEY || undefined);
if (yt.skipped) log('YouTube: skipped (no key)');
yt.failed.forEach((x) => failed.add(x));
if (yt.lists.length) {
  saveDay(store, { date: today, fetchedAt: new Date().toISOString(), lists: yt.lists });
  if (dryRun) memory.set(today, { date: today, fetchedAt: '', lists: [...(memory.get(today)?.lists ?? []), ...yt.lists] });
}

// 4. Read the window back. It ends at the newest data we have, not at today, so a source that is
//    down for days changes nothing. Saved rows are cleaned again in case namespace lists grew.
const newest = [...dailyDates(store), ...memory.keys()].sort().at(-1) ?? today;
const days = readDays(store, addDays(newest, -(TREND.chartDays + 2)));
for (const [date, d] of memory) {
  const i = days.findIndex((x) => x.date === date);
  if (i >= 0) days[i] = { ...days[i], lists: [...days[i].lists.filter((l) => !d.lists.some((n) => n.list === l.list)), ...d.lists] };
  else days.push(d);
}
days.sort((a, b) => a.date.localeCompare(b.date));
for (const d of days) d.lists = d.lists.map((l) => (l.list.startsWith('yt') ? l : cleanList(l, sites, rules.blocklist)));

// 5. Wikidata for Wikipedia items that could be shown: 50 titles per request, reused for 30 days.
const facts: Record<string, WdFacts> = readFacts(store);
const types = readTypes(store);
const need = new Map<string, Set<string>>();
const candidates = new Set<string>();
for (const list of new Set(days.flatMap((d) => d.lists.map((l) => l.list)))) {
  if (list.startsWith('yt')) continue;
  for (const s of computeList(days, list)?.stats ?? []) {
    if (s.dropped) continue;
    const project = projectOf(list, s.key);
    candidates.add(`${project}:${titleOf(list, s.key)}`);
    const f = facts[`${project}:${titleOf(list, s.key)}`];
    if (f && (f.v === FACTS_VERSION || !f.qid) && fresh(f.checked, TREND.wikidataDays)) continue;
    (need.get(project) ?? need.set(project, new Set()).get(project)!).add(titleOf(list, s.key));
  }
}
let factsChanged = false;
let typesChanged = false;
if (!offline) {
  for (const [project, titles] of need) {
    try {
      const got = await fetchFactsByTitle(http, project, [...titles], today);
      for (const [t, f] of Object.entries(got.facts)) facts[`${project}:${t}`] = f;
      // Titles Wikidata answered with no item are remembered too, so we do not ask every day.
      // A failed lookup changes nothing: the old answer stays.
      for (const t of got.answered) if (!got.facts[t]) facts[`${project}:${t}`] = { qid: '', types: [], occupations: [], checked: today };
      factsChanged = true;
    } catch (e) { notes.push(`Wikidata for ${project}: ${(e as Error).message}`); }
  }
  // Recent deaths that Wikidata may not have yet: English Wikipedia's "YYYY deaths" category,
  // checked every day for every person who could be shown (the Wikidata answer is kept 30 days).
  const people = new Map<string, string[]>();
  for (const k of candidates) { const f = facts[k]; if (f?.types.includes('Q5') && f.en) (people.get(f.en) ?? people.set(f.en, []).get(f.en)!).push(k); }
  if (people.size) {
    try {
      const got = await fetchDeathCats(http, [...people.keys()], today);
      for (const [en, keys] of people) for (const k of keys) {
        const before = JSON.stringify(facts[k].deathCat);
        if (got[en]) facts[k].deathCat = got[en]; else delete facts[k].deathCat;
        if (JSON.stringify(facts[k].deathCat) !== before) factsChanged = true;
      }
    } catch (e) { notes.push(`Wikipedia death categories: ${(e as Error).message}`); }
  }
  // Walk up the type tree (P279) so "Lok Sabha election" is known to be an election.
  for (let level = 0; level < 4; level++) {
    const missing = missingTypes(Object.values(facts).filter((f) => f.qid), types).slice(0, 500);
    if (!missing.length) break;
    try { Object.assign(types, await fetchTypes(http, missing, today)); typesChanged = true; }
    catch (e) { notes.push(`Wikidata types: ${(e as Error).message}`); break; }
    for (const q of missing) types[q] ??= { label: '', parents: [], checked: today };
  }
  // Check that every rule ID still has the name we gave it.
  const ruleNames = ruleIds(rules.wikidata);
  try {
    const ask = Object.keys(ruleNames).filter((q) => !types[q]);
    const named = await fetchTypes(http, ask, today);
    Object.assign(types, named);
    for (const q of ask) types[q] ??= { label: '', parents: [], checked: today };
    typesChanged ||= ask.length > 0;
  } catch (e) { notes.push(`Wikidata rule check: ${(e as Error).message}`); }
  for (const [q, want] of Object.entries(ruleNames)) {
    const got = types[q]?.label;
    if (got && got.toLowerCase() !== want.toLowerCase()) notes.push(`Rule ${q} is "${got}" on Wikidata, not "${want}": check data/trend-wikidata.json`);
  }
}
const wd = { facts: Object.fromEntries(Object.entries(facts).filter(([, f]) => f.qid)), types };

// 6. Compute. Keep the previous file only when there is no data at all; if the data is there but
//    the rules leave nothing to show, that is the honest result.
const previous = readLatest(store);
const { out, report } = buildTrends(days, rules, wd, new Date().toISOString(), [...failed]);
if (days.length === 0 && previous) {
  log('No data at all: keeping the previous latest.json');
  saveLatest(store, { ...previous, stale: [...new Set([...previous.stale, ...failed])] });
} else if (days.length) {
  saveLatest(store, out);
}
// 6b. Trend Calls. A call is checked once its check date has data; a decided result is kept, so a
//     later change to the data never rewrites history. A call about a topic that is now unsafe to
//     show (a death, a crime, politics, a place, hidden by hand) is withdrawn and left off the page.
// --calls FILE reads sample calls instead of Aman's file (for screenshots and tests only).
const calls: Call[] = (opt('calls') ? JSON.parse(readFileSync(opt('calls')!, 'utf8')) : readRule<{ calls: Call[] }>('trend-calls.json')).calls;
const callProblems = checkCalls(calls);
for (const p of callProblems) notes.push(`trend-calls.json: ${p}`);
let callResults: CallResult[] = [];
if (!callProblems.length && calls.length) {
  const before = new Map(readCallResults(store).map((r) => [r.id, r]));
  const unsafe = new Set([
    ...report.dropped.filter((d) => ['adult', 'hidden', 'sensitive', 'unchecked'].includes(d.kind)).map((d) => `${d.list} ${d.key}`),
    ...out.trends.filter((t) => t.safety !== 'ok' || t.place).map((t) => `${t.list} ${t.key}`),
  ]);
  const dayMap = new Map<string, DayFile>();
  const dayOf = (d: string) => dayMap.get(d) ?? dayMap.set(d, readDay(store, d)).get(d)!;
  for (const c of calls) {
    if (callKeys(c).some(({ list, key }) => unsafe.has(`${list} ${key}`) || rules.hide.keys.includes(key))) {
      callResults.push({ id: c.id, status: 'withdrawn', detail: 'The topic is no longer one we show.' });
      continue;
    }
    const old = before.get(c.id);
    if (!c.result && old && (old.status === 'right' || old.status === 'wrong') && old.by === 'data') { callResults.push(old); continue; }
    if (c.rule.type !== 'manual') for (let i = 0; i < 7; i++) dayOf(addDays(c.check, -i));
    const list = c.rule.type === 'manual' ? undefined : c.rule.list;
    const r = judgeCall(c, dayMap, list ? out.lastDate[list] : today);
    callResults.push(r.status === 'right' || r.status === 'wrong' ? { ...r, checkedAt: today } : r);
  }
}
if (!callProblems.length) saveCallResults(store, callResults, new Date().toISOString());

if (sitesChanged) saveSites(store, sites);
if (factsChanged) saveFacts(store, facts);
if (typesChanged) saveTypes(store, types);
tidy(store, today);

// 7. Summary for the log and the GitHub Actions run page.
const count = (k: string) => report.dropped.filter((d) => d.kind === k).length;
const lines: string[] = [];
lines.push(`# Shongken Trends update ${today}${dryRun ? ' (dry run: nothing written)' : ''}`);
lines.push(`Requests: ${http.requests}. Days fetched: ${fetchedDays.length ? `${fetchedDays[0]} to ${fetchedDays.at(-1)}` : 'none'}. Failed lists: ${[...failed].join(', ') || 'none'}.`);
lines.push(`Last data date: ${Object.entries(out.lastDate).map(([l, d]) => `${l} ${d}`).join(', ') || 'none'}`);
lines.push(`History in the 28-day base window: ${Object.entries(report.baseCoverage).map(([l, n]) => `${l} ${n}d`).join(', ')}`);
lines.push(`Trends: ${out.trends.length} kept (${out.trends.filter((t) => t.safety === 'listOnly').length} politics, list only). Left out: ${count('volume')} under the minimum, ${count('one-day')} rose on one day only, ${count('unchecked')} without a Wikidata item, ${count('sensitive')} sensitive, ${count('adult')} adult, ${count('hidden')} hidden by hand, ${count('not-article')} not articles.`);
if (calls.length) lines.push(`Trend Calls: ${calls.length} (${['open', 'right', 'wrong', 'undecided', 'withdrawn'].map((k) => `${callResults.filter((r) => r.status === k).length} ${k}`).join(', ')}).`);
for (const n of notes) lines.push(`Note: ${n}`);
for (const c of CATEGORIES) {
  const top = topRising(out, { category: c.id, limit: 5 });
  if (!top.length) continue;
  lines.push(`\n## ${c.label}`);
  for (const t of top) lines.push(`- ${t.title} [${t.list}] ${t.isNew ? 'New' : `${t.growth! > 0 ? '+' : ''}${t.growth}%`}, ${t.last7.toLocaleString('en-IN')} in 7 days`);
}
if (dryRun) lines.push(`\nWould write: ${store.writes.length ? store.writes.join(', ') : 'nothing'}`);
const text = lines.join('\n');
console.log(`\n${text}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
if (opt('report')) writeFileSync(opt('report')!, `${JSON.stringify({ out, report }, null, 1)}\n`);
