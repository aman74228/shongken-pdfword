// Wikimedia Analytics API (no key). Pageview data is published under CC0.
// - wiki-in: the most viewed articles from readers in India, across all Wikimedia projects
//   ("top per country"). Wikimedia rounds these counts up to protect privacy, so values are ceilings.
// - wiki-hi, wiki-bn, …: the most viewed articles on each Indian-language Wikipedia, from
//   readers anywhere. These are not India-only, and pages must say so.
import type { DayList, ListInfo } from '../types.ts';
import type { Http } from '../http.ts';
import { keepRows } from '../config.ts';

const API = 'https://wikimedia.org/api/rest_v1/metrics/pageviews';

export const INDIC_WIKIS: { lang: string; name: string }[] = [
  { lang: 'hi', name: 'Hindi' },
  { lang: 'bn', name: 'Bengali' },
  { lang: 'ta', name: 'Tamil' },
  { lang: 'te', name: 'Telugu' },
  { lang: 'mr', name: 'Marathi' },
  { lang: 'gu', name: 'Gujarati' },
  { lang: 'kn', name: 'Kannada' },
  { lang: 'ml', name: 'Malayalam' },
];

const CREDIT = 'Pageview data from the Wikimedia Foundation, CC0';
const wikiLink = (project: string, title: string) => `https://${project}.org/wiki/${encodeURIComponent(title).replace(/%2F/g, '/')}`;

export const WIKI_LISTS: ListInfo[] = [
  {
    id: 'wiki-in',
    source: 'wikipedia',
    measure: 'views on Wikipedia in India',
    badge: 'Wikipedia in India',
    credit: CREDIT,
    linkFor: (key) => { const [project, title] = splitKey(key); return wikiLink(project, title); },
    keepDays: Infinity,
  },
  ...INDIC_WIKIS.map(({ lang, name }): ListInfo => ({
    id: `wiki-${lang}`,
    source: 'wikipedia',
    measure: `views on ${name} Wikipedia (readers anywhere)`,
    badge: `${name} Wikipedia`,
    credit: CREDIT,
    linkFor: (key) => wikiLink(`${lang}.wikipedia`, key),
    keepDays: Infinity,
  })),
];

/** wiki-in keys carry the project, because India's top list mixes projects. */
export const splitKey = (key: string): [string, string] => {
  const i = key.indexOf(':');
  return [key.slice(0, i), key.slice(i + 1)];
};
export const projectOf = (list: string, key: string) => (list === 'wiki-in' ? splitKey(key)[0] : `${list.slice(5)}.wikipedia`);
export const titleOf = (list: string, key: string) => (list === 'wiki-in' ? splitKey(key)[1] : key);

const ymd = (date: string) => date.replace(/-/g, '/');

export interface WikiFilter {
  mainPages: string[];
  namespaces: string[];
}

/** Main Page, Special pages, search pages and other non-articles. */
export function isNonArticle(title: string, f: WikiFilter): boolean {
  if (!title || title === '-' || title === '-1') return true;
  if (f.mainPages.includes(title)) return true;
  const i = title.indexOf(':');
  if (i > 0 && f.namespaces.some((ns) => ns.toLowerCase() === title.slice(0, i).toLowerCase())) return true;
  return false;
}

/** A day's raw lists (Wikipedia articles only for India). Filter them with `cleanList` before saving. */
export async function fetchWikiDay(http: Http, date: string, only?: string[]): Promise<{ lists: DayList[]; failed: string[] }> {
  const want = (list: string) => !only || only.includes(list);
  const lists: DayList[] = [];
  const failed: string[] = [];
  // India, across projects. Only Wikipedia projects are kept (not Commons, Wiktionary, …).
  if (want('wiki-in')) try {
    const j = await http.getJson(`${API}/top-per-country/IN/all-access/${ymd(date)}`, `wiki-in ${date}`);
    if (j) {
      const arts: any[] = j.items?.[0]?.articles ?? [];
      const rows = arts
        .filter((a) => /\.wikipedia$/.test(a.project))
        .map((a) => ({ key: `${a.project}:${a.article}`, value: Number(a.views_ceil ?? a.views ?? 0) }));
      lists.push({ list: 'wiki-in', rows });
    }
  } catch (e) {
    failed.push('wiki-in');
  }
  for (const { lang } of INDIC_WIKIS) {
    const list = `wiki-${lang}`;
    if (!want(list)) continue;
    try {
      const j = await http.getJson(`${API}/top/${lang}.wikipedia/all-access/${ymd(date)}`, `${list} ${date}`);
      if (!j) continue;
      const arts: any[] = j.items?.[0]?.articles ?? [];
      const rows = arts.map((a) => ({ key: String(a.article), value: Number(a.views ?? 0) }));
      lists.push({ list, rows });
    } catch {
      failed.push(list);
    }
  }
  return { lists, failed };
}

/** One Wikipedia's own names for its namespaces and its main page (cached for 30 days). */
export interface SiteInfo { mainPage: string; namespaces: string[]; checked: string }

/** Reads a Wikipedia's namespace names (local, English and aliases) and main page. */
export async function fetchSiteInfo(http: Http, project: string, today: string): Promise<SiteInfo | null> {
  const params = new URLSearchParams({ action: 'query', meta: 'siteinfo', siprop: 'general|namespaces|namespacealiases', format: 'json', formatversion: '2', maxlag: '5' });
  const j = await http.getJson(`https://${project}.org/w/api.php?${params}`, `${project} siteinfo`);
  if (!j?.query) return null;
  const names = new Set<string>();
  for (const ns of Object.values<any>(j.query.namespaces ?? {})) {
    if (ns.id === 0) continue;
    for (const n of [ns.name, ns.canonical]) if (n) names.add(String(n).replace(/ /g, '_'));
  }
  for (const a of j.query.namespacealiases ?? []) if (a.id !== 0 && a.alias) names.add(String(a.alias).replace(/ /g, '_'));
  return { mainPage: String(j.query.general?.mainpage ?? 'Main Page').replace(/ /g, '_'), namespaces: [...names], checked: today };
}

/** Drops non-articles (main page, any namespace of that wiki, plus the static backup list) and trims. */
export function cleanList(l: DayList, sites: Record<string, SiteInfo>, backup: WikiFilter): DayList {
  const rows = l.rows.filter((r) => {
    const project = projectOf(l.list, r.key);
    const title = titleOf(l.list, r.key);
    const si = sites[project];
    const f: WikiFilter = si ? { mainPages: [...backup.mainPages, si.mainPage], namespaces: [...backup.namespaces, ...si.namespaces] } : backup;
    return !isNonArticle(title, f);
  });
  return { list: l.list, rows: rows.slice(0, keepRows(l.list)) };
}
