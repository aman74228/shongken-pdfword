// A second check for recent deaths, because Wikidata's date of death (P570) is often added days
// after Wikipedia reports a death. English Wikipedia puts every person who died in a year into
// "Category:YYYY deaths", and its API says when that category was added to the page. If it was
// added in the last 60 days (recentDeathDays), we treat the person as having died recently.
// Only people (Wikidata Q5) with an English article are checked; 50 titles per request.
import type { Http } from './http.ts';

const API = 'https://en.wikipedia.org/w/api.php';

/** When a "YYYY deaths" category was added to an English Wikipedia page. */
export interface DeathCat { cat: string; added: string }

/** The death categories worth asking about on `today`: this year and last year. */
export const deathCategories = (today: string) => {
  const y = Number(today.slice(0, 4));
  return [`Category:${y} deaths`, `Category:${y - 1} deaths`];
};

/** The newest death category on each page, by English title. Pages without one are absent. */
export async function fetchDeathCats(http: Http, titles: string[], today: string): Promise<Record<string, DeathCat>> {
  const out: Record<string, DeathCat> = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const params = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'categories', redirects: '1',
      titles: batch.join('|'), clcategories: deathCategories(today).join('|'), clprop: 'timestamp', cllimit: 'max', maxlag: '5',
    });
    const j = await http.getJson(`${API}?${params}`, 'wikipedia death categories');
    // No answer is a failed check, never "nobody died": the caller keeps what it knew.
    if (!j?.query) throw new Error('no answer');
    // Follow redirects and normalised titles back to the title we asked for.
    const back = new Map<string, string>(batch.map((t) => [t, t]));
    for (const n of j?.query?.normalized ?? []) back.set(n.to, back.get(n.from) ?? n.from);
    for (const r of j?.query?.redirects ?? []) back.set(r.to, back.get(r.from) ?? r.from);
    for (const p of j?.query?.pages ?? []) {
      const key = back.get(p.title);
      const cats = (p.categories ?? []).filter((c: any) => c.timestamp).sort((a: any, b: any) => b.timestamp.localeCompare(a.timestamp));
      if (key && cats.length) out[key] = { cat: cats[0].title.replace(/^Category:/, ''), added: cats[0].timestamp.slice(0, 10) };
    }
  }
  return out;
}
