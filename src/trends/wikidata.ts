// Wikidata checks for Wikipedia items, 50 titles per request (wbgetentities).
// What we read for each item: its type (P31, and the broader types those belong to through P279),
// occupation (P106), date of death (P570) and party membership (P102).
// The same rules work for every language's Wikipedia, because Wikidata is shared.
import type { Http } from './http.ts';
import type { CategoryId, Safety } from './types.ts';
import type { DeathCat } from './deaths.ts';

const API = 'https://www.wikidata.org/w/api.php';

/** What we keep about one Wikipedia article (cached for 30 days). */
export interface WdFacts {
  qid: string;
  types: string[];
  occupations: string[];
  /** Latest date of death, YYYY-MM-DD, when the item has one. */
  died?: string;
  party?: boolean;
  /** The English Wikipedia title, so the English word lists check every language too. */
  en?: string;
  /** Watched properties the item has (WATCHED), e.g. P1399 "convicted of". */
  has?: string[];
  /** English Wikipedia's "YYYY deaths" category and when it was added (people only; see deaths.ts). */
  deathCat?: DeathCat;
  /** Shape version: older answers are fetched again. */
  v?: number;
  checked: string;
}

export const FACTS_VERSION = 2;
/** Properties whose mere presence a rule can use. */
export const WATCHED = ['P102', 'P1399'];

/** A type's English name and the broader types it belongs to (cached for 90 days). */
export interface WdType { label: string; parents: string[]; checked: string }

export interface WdRuleGroup { types: Record<string, string>; occupations: Record<string, string>; properties?: Record<string, string> }
export interface WdRules {
  recentDeathDays: number;
  hide: WdRuleGroup;
  sensitive: WdRuleGroup;
  listOnly: WdRuleGroup;
  /** Countries, states and cities: always category Other and never political, whatever else
   *  Wikidata says (Cuba is also a "communist state", which leads up to "political party"). */
  places?: WdRuleGroup;
  categories: Partial<Record<CategoryId, WdRuleGroup>>;
}

/** enwiki for en.wikipedia, hiwiki for hi.wikipedia. */
export const siteId = (project: string) => `${project.split('.')[0].replace(/-/g, '_')}wiki`;

const ids = (claims: any, p: string): string[] =>
  (claims?.[p] ?? []).map((c: any) => c?.mainsnak?.datavalue?.value?.id).filter(Boolean);

/** Wikidata dates look like "+2026-12-20T00:00:00Z"; low-precision dates are kept as given. */
const day = (t: string) => t.replace(/^\+/, '').slice(0, 10);

export function factsFrom(entity: any, today: string): WdFacts {
  const c = entity.claims ?? {};
  const has = WATCHED.filter((p) => c[p]?.length);
  const en = entity.sitelinks?.enwiki?.title;
  const deaths = (c.P570 ?? []).map((x: any) => x?.mainsnak?.datavalue?.value?.time).filter(Boolean).map(day).sort();
  return {
    qid: entity.id,
    types: ids(c, 'P31'),
    occupations: ids(c, 'P106'),
    ...(deaths.length ? { died: deaths.at(-1) } : {}),
    ...(c.P102?.length ? { party: true } : {}),
    ...(en ? { en } : {}),
    ...(has.length ? { has } : {}),
    v: FACTS_VERSION,
    checked: today,
  };
}

/** Facts for up to 50 titles per request on one Wikipedia. `answered` lists the titles Wikidata
 *  actually answered for; one of those missing from `facts` has no Wikidata item. */
export async function fetchFactsByTitle(http: Http, project: string, titles: string[], today: string): Promise<{ facts: Record<string, WdFacts>; answered: string[] }> {
  const site = siteId(project);
  const out: Record<string, WdFacts> = {};
  const answered: string[] = [];
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const back = new Map(batch.map((t) => [t.replace(/_/g, ' '), t]));
    const params = new URLSearchParams({ action: 'wbgetentities', format: 'json', formatversion: '2', sites: site, titles: [...back.keys()].join('|'), props: 'claims|sitelinks', sitefilter: site === 'enwiki' ? site : `${site}|enwiki`, maxlag: '5' });
    const j = await http.getJson(`${API}?${params}`, `wikidata ${site}`);
    if (!j?.entities) continue;
    answered.push(...batch);
    for (const e of Object.values<any>(j?.entities ?? {})) {
      if (!e?.id || e.missing !== undefined) continue;
      const t = e.sitelinks?.[site]?.title;
      const key = back.get(t);
      if (key) out[key] = factsFrom(e, today);
    }
  }
  return { facts: out, answered };
}

/** Names and parent types for type IDs (P279), 50 per request. */
export async function fetchTypes(http: Http, qids: string[], today: string): Promise<Record<string, WdType>> {
  const out: Record<string, WdType> = {};
  for (let i = 0; i < qids.length; i += 50) {
    const params = new URLSearchParams({ action: 'wbgetentities', format: 'json', formatversion: '2', ids: qids.slice(i, i + 50).join('|'), props: 'labels|claims', languages: 'en', maxlag: '5' });
    const j = await http.getJson(`${API}?${params}`, 'wikidata types');
    for (const e of Object.values<any>(j?.entities ?? {})) {
      if (!e?.id || e.missing !== undefined) continue;
      out[e.id] = { label: e.labels?.en?.value ?? '', parents: ids(e.claims, 'P279'), checked: today };
    }
  }
  return out;
}

/** The item's types plus every broader type we know, up to `depth` levels. */
export function typeClosure(types: string[], known: Record<string, WdType>, depth = 4): Set<string> {
  const seen = new Set(types);
  let frontier = [...types];
  for (let d = 0; d < depth && frontier.length; d++) {
    const next: string[] = [];
    for (const t of frontier) for (const p of known[t]?.parents ?? []) if (!seen.has(p)) { seen.add(p); next.push(p); }
    frontier = next;
  }
  return seen;
}

/** Type IDs we still need to look up to walk `depth` levels up from these items. */
export function missingTypes(items: WdFacts[], known: Record<string, WdType>, depth = 4): string[] {
  const need = new Set<string>();
  for (const it of items) {
    let frontier = [...it.types];
    for (let d = 0; d < depth && frontier.length; d++) {
      const next: string[] = [];
      for (const t of frontier) {
        if (!known[t]) need.add(t);
        else next.push(...known[t].parents);
      }
      frontier = next;
    }
  }
  return [...need];
}

const hit = (g: WdRuleGroup, all: Set<string>, occ: string[], has: string[] = []) =>
  Object.keys(g.types).find((q) => all.has(q)) ?? Object.keys(g.occupations).find((q) => occ.includes(q)) ?? Object.keys(g.properties ?? {}).find((p) => has.includes(p));

export interface WdVerdict { safety: Safety | 'hidden'; reason?: string; category?: CategoryId; place?: true }

export function judge(f: WdFacts, rules: WdRules, known: Record<string, WdType>, today: string): WdVerdict {
  const all = typeClosure(f.types, known);
  const name = (q: string, g: WdRuleGroup) => g.types[q] ?? g.occupations[q] ?? g.properties?.[q] ?? q;
  let h = hit(rules.hide, all, f.occupations);
  if (h) return { safety: 'hidden', reason: `adult content (Wikidata: ${name(h, rules.hide)})` };
  // A place is a place: no other Wikidata rule applies to it.
  if (rules.places && hit(rules.places, all, [])) return { safety: 'ok', category: 'other', place: true };
  if (f.died) {
    const since = (Date.parse(today) - Date.parse(f.died)) / 86400000;
    if (since >= 0 && since <= rules.recentDeathDays) return { safety: 'sensitive', reason: `died on ${f.died} (Wikidata)` };
  }
  if (f.deathCat) {
    const since = (Date.parse(today) - Date.parse(f.deathCat.added)) / 86400000;
    if (since >= 0 && since <= rules.recentDeathDays) return { safety: 'sensitive', reason: `Wikipedia added "${f.deathCat.cat}" on ${f.deathCat.added}` };
  }
  h = hit(rules.sensitive, all, f.occupations, f.has);
  if (h) return { safety: 'sensitive', reason: `${name(h, rules.sensitive)} (Wikidata)` };
  let category: CategoryId | undefined;
  for (const [id, g] of Object.entries(rules.categories) as [CategoryId, WdRuleGroup][]) if (hit(g, all, f.occupations)) { category = id; break; }
  h = hit(rules.listOnly, all, f.occupations, f.has);
  if (h) return { safety: 'listOnly', reason: `${name(h, rules.listOnly)} (Wikidata)`, category };
  if (f.party) return { safety: 'listOnly', reason: 'member of a political party (Wikidata)', category };
  return { safety: 'ok', category };
}

/** Every rule ID with the name it should have, for the label check. */
export function ruleIds(rules: WdRules): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (g?: WdRuleGroup) => { if (g) { Object.assign(out, g.types, g.occupations, g.properties ?? {}); } };
  add(rules.hide); add(rules.sensitive); add(rules.listOnly); add(rules.places);
  for (const g of Object.values(rules.categories)) add(g);
  return out;
}
