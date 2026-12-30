// Stable, readable URL slugs for trend pages.

/** Latin letters and digits joined by hyphens. Empty when the title has no Latin text. */
export function latinSlug(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
}

/** Short stable hash (FNV-1a) for titles in Indian scripts, where no Latin slug exists. */
export function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (const ch of new TextEncoder().encode(s)) { h ^= ch; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).padStart(7, '0');
}

/**
 * wiki-in English article "Pushpa_2:_The_Rule" → "pushpa-2-the-rule".
 * Other lists get a prefix ("hi-…", "yt-…") so the same words on two lists never collide.
 * Titles with no Latin letters use the Wikidata id when known, else a short hash.
 */
export function slugFor(list: string, key: string, title: string, qid?: string): string {
  if (list.startsWith('yt')) return `yt-${key.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
  const base = latinSlug(title);
  const lang = list === 'wiki-in' ? (key.split('.')[0] === 'en' ? '' : key.split('.')[0]) : list.slice(5);
  const body = base || (qid ? qid.toLowerCase() : shortHash(key));
  return lang ? `${lang}-${body}` : body;
}
