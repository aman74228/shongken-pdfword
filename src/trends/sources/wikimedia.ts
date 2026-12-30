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
    badge: 'Wikipedia, India',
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

export async function fetchWikiDay(http: Http, date: string, filter: WikiFilter, only?: string[]): Promise<{ lists: DayList[]; failed: string[] }> {
  const want = (list: string) => !only || only.includes(list);
  const lists: DayList[] = [];
  const failed: string[] = [];
  // India, across projects. Only Wikipedia projects are kept (not Commons, Wiktionary, …).
  if (want('wiki-in')) try {
    const j = await http.getJson(`${API}/top-per-country/IN/all-access/${ymd(date)}`, `wiki-in ${date}`);
    if (j) {
      const arts: any[] = j.items?.[0]?.articles ?? [];
      const rows = arts
        .filter((a) => /\.wikipedia$/.test(a.project) && !isNonArticle(a.article, filter))
        .map((a) => ({ key: `${a.project}:${a.article}`, value: Number(a.views_ceil ?? a.views ?? 0) }))
        .slice(0, keepRows('wiki-in'));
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
      const rows = arts
        .filter((a) => !isNonArticle(a.article, filter))
        .map((a) => ({ key: String(a.article), value: Number(a.views ?? 0) }))
        .slice(0, keepRows(list));
      lists.push({ list, rows });
    } catch {
      failed.push(list);
    }
  }
  return { lists, failed };
}

export interface ArticleMeta {
  /** Visible (non-hidden) Wikipedia categories. */
  cats: string[];
  desc?: string;
  qid?: string;
  /** Wikipedia namespace; 0 is an article. Talk, user and other pages are dropped. */
  ns?: number;
  checked: string;
}

/** Categories, short description and Wikidata id for up to 50 titles per request, per wiki. */
export async function fetchArticleMeta(http: Http, project: string, titles: string[], today: string): Promise<Record<string, ArticleMeta>> {
  const out: Record<string, ArticleMeta> = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    let cont: Record<string, string> = {};
    for (let page = 0; page < 6; page++) {
      const params = new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2', redirects: '1', maxlag: '5',
        prop: 'categories|description|pageprops', ppprop: 'wikibase_item', clshow: '!hidden', cllimit: 'max',
        titles: batch.map((t) => t.replace(/_/g, ' ')).join('|'), ...cont,
      });
      const j = await http.getJson(`https://${project}.org/w/api.php?${params}`, `${project} categories`);
      if (!j) break;
      // Map normalised and redirected titles back to the keys we asked for.
      const back = new Map<string, string>();
      for (const t of batch) back.set(t.replace(/_/g, ' '), t);
      for (const n of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) back.set(n.to, back.get(n.from) ?? n.from);
      for (const p of j.query?.pages ?? []) {
        const key = back.get(p.title) ?? p.title.replace(/ /g, '_');
        const m = (out[key] ??= { cats: [], checked: today });
        for (const c of p.categories ?? []) m.cats.push(String(c.title).replace(/^[^:]+:/, ''));
        if (typeof p.ns === 'number') m.ns = p.ns;
        if (p.description) m.desc = p.description;
        if (p.pageprops?.wikibase_item) m.qid = p.pageprops.wikibase_item;
      }
      if (!j.continue) break;
      cont = j.continue;
    }
  }
  return out;
}
