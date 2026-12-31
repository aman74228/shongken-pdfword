// Category and safety rules, driven by the JSON files Aman edits in data/.
import type { CategoryId, Safety } from './types.ts';

export interface CategoryMap {
  categories: Record<CategoryId, { keywords: string[]; wikiCategories: string[] }>;
  /** YouTube's own category id → ours. */
  youtubeCategories: Record<string, CategoryId>;
  /** Trend slug → category, wins over everything else. */
  overrides: Record<string, CategoryId>;
}

export interface Blocklist {
  mainPages: string[];
  namespaces: string[];
  /** Never shown anywhere (titles or keys, exact). */
  titles: string[];
  /** Hidden everywhere: adult content. */
  blocked: { keywords: string[]; wikiCategories: string[]; partOfWord?: string[] };
  /** Kept out everywhere: deaths, disasters, crime, violence. */
  sensitive: { keywords: string[]; wikiCategories: string[] };
  /** Politics and elections: full list only. */
  listOnly?: { keywords: string[] };
  /** Slugs a rule caught by mistake; shown again (the hide list still wins). */
  allow?: string[];
}

export interface HideList {
  /** Trend slugs or source keys Aman hides by hand. */
  slugs: string[];
  keys: string[];
  /** Wikidata IDs: hides the topic in every language at once. */
  qids?: string[];
}

export interface ItemFacts {
  slug: string;
  key: string;
  title: string;
  wikiCats?: string[];
  desc?: string;
  ytCategory?: string;
}

/** Lower case, underscores to spaces, accents kept (Indian scripts have none to strip). */
const norm = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

/** Whole-word (or whole-phrase) match for Latin text; plain substring for other scripts. */
export function hasKeyword(text: string, kw: string): boolean {
  const t = norm(text);
  const k = norm(kw);
  if (!k) return false;
  if (!/^[\x00-\x7f]+$/.test(k)) return t.includes(k);
  const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(t);
}

const catHit = (cats: string[] | undefined, needle: string) => !!cats?.some((c) => norm(c).includes(norm(needle)));

export function categorise(item: ItemFacts, map: CategoryMap): CategoryId {
  const o = map.overrides[item.slug];
  if (o) return o;
  const text = `${item.title} ${item.desc ?? ''}`;
  let best: CategoryId = 'other';
  let bestScore = 0;
  for (const [id, rule] of Object.entries(map.categories) as [CategoryId, CategoryMap['categories'][CategoryId]][]) {
    if (id === 'other') continue;
    // A keyword in the title or short description counts double a category hit.
    const score = 2 * rule.keywords.filter((k) => hasKeyword(text, k)).length + rule.wikiCategories.filter((c) => catHit(item.wikiCats, c)).length;
    if (score > bestScore) { best = id; bestScore = score; }
  }
  if (bestScore === 0 && item.ytCategory && map.youtubeCategories[item.ytCategory]) return map.youtubeCategories[item.ytCategory];
  return best;
}

export function safetyOf(item: ItemFacts, block: Blocklist, hide: HideList): { safety: Safety | 'hidden'; reason?: string } {
  if (hide.slugs.includes(item.slug) || hide.keys.includes(item.key)) return { safety: 'hidden', reason: 'hidden by hand (trend-hide.json)' };
  if (block.titles.some((t) => norm(t) === norm(item.title) || t === item.key)) return { safety: 'hidden', reason: 'on the blocklist (titles)' };
  if (block.allow?.includes(item.slug)) return { safety: 'ok' };
  const text = `${item.title} ${item.desc ?? ''}`;
  const kw = (list: string[]) => list.find((k) => hasKeyword(text, k));
  const ct = (list: string[]) => list.find((c) => catHit(item.wikiCats, c));
  const b = kw(block.blocked.keywords) ?? ct(block.blocked.wikiCategories) ?? (block.blocked.partOfWord ?? []).find((w) => norm(text).includes(norm(w)));
  if (b) return { safety: 'blocked', reason: `adult content (word "${b}")` };
  const s = kw(block.sensitive.keywords) ?? ct(block.sensitive.wikiCategories);
  if (s) return { safety: 'sensitive', reason: `word "${s}"` };
  const l = kw(block.listOnly?.keywords ?? []);
  if (l) return { safety: 'listOnly', reason: `word "${l}"` };
  return { safety: 'ok' };
}
