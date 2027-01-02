// Homepage search: plain matching over a small list built at build time (search-index.ts).
// Runs in the browser and in the Node test (tests/search.test.ts). No library.

/** One search entry: name, link, the grey line under it, and extra words it answers to. */
export interface Entry { n: string; h: string; g: string; k: string }
interface Prepared { e: Entry; name: string[]; words: string[] }

// Words that carry no meaning in a request like "resize my photo for the SBI form".
const STOP = new Set(['a', 'an', 'the', 'to', 'for', 'my', 'of', 'in', 'on', 'and', 'or', 'i', 'me', 'want', 'need', 'how', 'do', 'can', 'is', 'it', 'with', 'into', 'online', 'free', 'tool']);

export const norm = (s: string) => s.toLowerCase().normalize('NFKD')
  .replace(/(\d)\s*kb\b/g, '$1 kb')          // "20kb" → "20 kb"
  .replace(/[^a-z0-9]+/g, ' ').trim();
const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const words = (s: string) => [...new Set(norm(s).split(' ').filter(Boolean).map(stem))];

export const prepare = (list: Entry[]): Prepared[] => list.map((e) => ({ e, name: words(e.n), words: words(`${e.n} ${e.g} ${e.k}`) }));

/** Numbers must match whole ("20" is not "200"); words match from the start ("sig" finds "signature"). */
const hits = (token: string, list: string[]) =>
  /^\d+$/.test(token) || token.length < 2 ? list.includes(token) : list.some((w) => w.startsWith(token));

/** Up to `limit` entries, best first. Words no entry knows are ignored. */
export function search(index: Prepared[], query: string, limit = 6): Entry[] {
  const tokens = [...new Set(norm(query).split(' ').filter((t) => t && !STOP.has(t)).map(stem))];
  const known = tokens.filter((t) => index.some((p) => hits(t, p.words)));
  if (!known.length) return [];
  // A rare word ("ssc") counts for more than a common one ("photo"); a word in the name counts triple.
  const weight = new Map(known.map((t) => [t, Math.log(1 + index.length / index.filter((p) => hits(t, p.words)).length)]));
  const rows = index.map((p, i) => {
    const matched = known.filter((t) => hits(t, p.words));
    return { p, i, n: matched.length, score: matched.reduce((s, t) => s + (hits(t, p.name) ? 3 : 1) * weight.get(t)!, 0) };
  });
  // Entries with every word first; if none has them all ("ssc photo"), the ones with the most.
  const best = Math.max(...rows.map((r) => r.n));
  return rows
    .filter((r) => r.n === best && r.n > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.p.e);
}
