// Trend Calls: Shongken's public predictions, written by Aman in data/trend-calls.json.
// Three kinds are checked automatically from the daily data on the check date; any other call
// (or one the data cannot settle) waits for Aman to write "result" by hand. Wrong calls stay.
import type { DayFile } from './types.ts';

export type CallRule =
  /** a gets more views than b over the 7 days ending on the check date. */
  | { type: 'beats'; list: string; a: string; b: string }
  /** key is in the top n of its list on the check date. */
  | { type: 'top'; list: string; key: string; n: number }
  /** key has more than `views` over the 7 days ending on the check date. */
  | { type: 'over'; list: string; key: string; views: number }
  /** Anything else: Aman marks it. */
  | { type: 'manual' };

export interface Call {
  id: string;
  /** Date the call was published, YYYY-MM-DD. */
  made: string;
  /** The claim in plain words, as it appears on the page. */
  claim: string;
  /** How "right" is measured, in plain words, shown under the claim. */
  measure: string;
  rule: CallRule;
  /** Date the call is checked, YYYY-MM-DD. */
  check: string;
  /** Aman's own verdict. It wins over the automatic one. */
  result?: 'right' | 'wrong';
  /** Optional note shown with the result. */
  note?: string;
}

export type Verdict = 'right' | 'wrong';

/** What the job worked out for one call, saved in calls.json on the trends-data branch. */
export interface CallResult {
  id: string;
  /** open: check date not reached or its data not in yet. undecided: the data cannot settle it. */
  status: 'open' | Verdict | 'undecided' | 'withdrawn';
  by?: 'data' | 'aman';
  /** Plain explanation with the numbers, e.g. "King: 9,01,200. Dune: about 2,10,000 or less." */
  detail?: string;
  checkedAt?: string;
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Known or bounded views of one key on one list over a run of days. */
interface Range { lo: number; hi: number; missing: number }

/**
 * Sum of a key's views over `dates`. A day when the key is not on the list means it was below the
 * list's cut-off (the smallest value shown that day), so the true number is between 0 and that.
 * Returns null when a day's list is missing altogether (not fetched).
 */
export function viewsRange(days: Map<string, DayFile>, list: string, key: string, dates: string[]): Range | null {
  let lo = 0, hi = 0, missing = 0;
  for (const d of dates) {
    const l = days.get(d)?.lists.find((x) => x.list === list);
    if (!l || !l.rows.length) return null;
    const row = l.rows.find((r) => r.key === key);
    if (row) { lo += row.value; hi += row.value; continue; }
    missing++;
    hi += Math.min(...l.rows.map((r) => r.value));
  }
  return { lo, hi, missing };
}

const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(Math.round(n));
const say = (r: Range) => (r.missing ? `${fmt(r.lo)} to ${fmt(r.hi)} (below the list on ${r.missing} day${r.missing > 1 ? 's' : ''})` : fmt(r.lo));
const name = (key: string) => key.replace(/^[a-z]{2,3}\.wikipedia:/, '').replace(/_/g, ' ');

/** Works out one call from the daily data. `today` is the newest date with complete data. */
export function judgeCall(call: Call, days: Map<string, DayFile>, lastDataDate: string | undefined): CallResult {
  if (call.result) return { id: call.id, status: call.result, by: 'aman' };
  if (!lastDataDate || call.check > lastDataDate) return { id: call.id, status: 'open' };
  const r = call.rule;
  if (r.type === 'manual') return { id: call.id, status: 'undecided', detail: 'Waiting for Shongken to check this call.' };
  const week = Array.from({ length: 7 }, (_, i) => addDays(call.check, i - 6));
  const out = (status: CallResult['status'], detail: string): CallResult => ({ id: call.id, status, by: status === 'right' || status === 'wrong' ? 'data' : undefined, detail });
  if (r.type === 'over') {
    const v = viewsRange(days, r.list, r.key, week);
    if (!v) return out('undecided', 'Some days of data are missing.');
    const d = `${name(r.key)}: ${say(v)} views in the 7 days to the check date; the call needed more than ${fmt(r.views)}.`;
    if (v.lo > r.views) return out('right', d);
    if (v.hi <= r.views) return out('wrong', d);
    return out('undecided', d);
  }
  if (r.type === 'beats') {
    const a = viewsRange(days, r.list, r.a, week);
    const b = viewsRange(days, r.list, r.b, week);
    if (!a || !b) return out('undecided', 'Some days of data are missing.');
    const d = `${name(r.a)}: ${say(a)}. ${name(r.b)}: ${say(b)}. Views in the 7 days to the check date.`;
    if (a.lo > b.hi) return out('right', d);
    if (a.hi <= b.lo) return out('wrong', d);
    return out('undecided', d);
  }
  // top: rank on the check date itself.
  const l = days.get(call.check)?.lists.find((x) => x.list === r.list);
  if (!l || !l.rows.length) return out('undecided', 'The data for the check date is missing.');
  const rank = l.rows.findIndex((x) => x.key === r.key) + 1;
  if (rank > 0) return out(rank <= r.n ? 'right' : 'wrong', `${name(r.key)} was number ${rank} on that day's list; the call needed the top ${r.n}.`);
  if (l.rows.length >= r.n) return out('wrong', `${name(r.key)} was not in the top ${fmt(l.rows.length)} that day; the call needed the top ${r.n}.`);
  return out('undecided', 'The list for that day is shorter than the rank the call needs.');
}

export interface Scorecard { made: number; decided: number; right: number; wrong: number; accuracy: number | null }

export function scorecard(results: CallResult[]): Scorecard {
  const right = results.filter((r) => r.status === 'right').length;
  const wrong = results.filter((r) => r.status === 'wrong').length;
  const made = results.filter((r) => r.status !== 'withdrawn').length;
  return { made, decided: right + wrong, right, wrong, accuracy: right + wrong ? Math.round((100 * right) / (right + wrong)) : null };
}

/** The topic keys a call is about, for the safety check. */
export const callKeys = (c: Call): { list: string; key: string }[] =>
  c.rule.type === 'beats' ? [{ list: c.rule.list, key: c.rule.a }, { list: c.rule.list, key: c.rule.b }]
    : c.rule.type === 'manual' ? [] : [{ list: c.rule.list, key: c.rule.key }];

/** Problems in Aman's file, shown in the job log and failing the tests. */
export function checkCalls(calls: Call[]): string[] {
  const bad: string[] = [];
  const iso = /^\d{4}-\d\d-\d\d$/;
  const ids = new Set<string>();
  for (const c of calls) {
    const at = `call "${c.id ?? '?'}"`;
    if (!c.id) bad.push('a call has no id');
    else if (ids.has(c.id)) bad.push(`${at}: the id is used twice`);
    ids.add(c.id);
    if (!iso.test(c.made ?? '')) bad.push(`${at}: "made" must be a date like 2027-01-05`);
    if (!iso.test(c.check ?? '')) bad.push(`${at}: "check" must be a date like 2027-01-12`);
    if (c.made && c.check && c.check <= c.made) bad.push(`${at}: the check date must be after the date it was made`);
    if (!c.claim?.trim()) bad.push(`${at}: "claim" is empty`);
    if (!c.measure?.trim()) bad.push(`${at}: "measure" is empty`);
    if (c.result && c.result !== 'right' && c.result !== 'wrong') bad.push(`${at}: "result" must be "right" or "wrong"`);
    const r = c.rule as CallRule | undefined;
    if (!r || !['beats', 'top', 'over', 'manual'].includes(r.type)) { bad.push(`${at}: rule type must be beats, top, over or manual`); continue; }
    if (r.type !== 'manual' && !r.list) bad.push(`${at}: the rule needs a list, e.g. "wiki-in"`);
    if (r.type === 'beats' && (!r.a || !r.b || r.a === r.b)) bad.push(`${at}: "beats" needs two different topics a and b`);
    if (r.type === 'top' && (!r.key || !(r.n >= 1))) bad.push(`${at}: "top" needs a key and n (1 or more)`);
    if (r.type === 'over' && (!r.key || !(r.views > 0))) bad.push(`${at}: "over" needs a key and views`);
    if (/\b(bet|wager|prize|reward|win money|₹)/i.test(`${c.claim} ${c.measure}`)) bad.push(`${at}: no money, bets or prizes in calls`);
  }
  return bad;
}
