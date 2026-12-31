// "Which got more attention?": pairs of safe topics from the same category and week, Wikipedia in
// India only. Pure functions, shared by the build (the pool) and the browser (rounds and score).
// Points only, kept on the visitor's device. No money, prizes or rewards anywhere.

export interface GameItem { slug: string; title: string; views: number }
export interface GamePair { cat: string; a: GameItem; b: GameItem }

export const ROUNDS = 10;
/** The bigger number must be at least this much bigger, so rounding never decides a round. */
export const MIN_RATIO = 1.2;

/** Every fair pair from a list of items, grouped by category. */
export function makePool(items: (GameItem & { cat: string })[]): GamePair[] {
  const byCat = new Map<string, (GameItem & { cat: string })[]>();
  for (const it of items) (byCat.get(it.cat) ?? byCat.set(it.cat, []).get(it.cat)!).push(it);
  const pairs: GamePair[] = [];
  for (const [cat, list] of byCat) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [x, y] = [list[i], list[j]];
      const hi = Math.max(x.views, y.views), lo = Math.min(x.views, y.views);
      if (lo > 0 && hi / lo >= MIN_RATIO) pairs.push({ cat, a: strip(x), b: strip(y) });
    }
  }
  return pairs;
}
const strip = ({ slug, title, views }: GameItem): GameItem => ({ slug, title, views });

/** A small seeded random generator, so tests can repeat a game. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; };
}

/** Picks the rounds: no topic twice in one game, categories mixed, left or right at random. */
export function pickRounds(pool: GamePair[], rand: () => number, n = ROUNDS): GamePair[] {
  const order = pool.map((p) => ({ p, k: rand() })).sort((x, y) => x.k - y.k).map((x) => x.p);
  const used = new Set<string>();
  const out: GamePair[] = [];
  // First pass: at most 4 rounds from one category, so a big category does not take over.
  for (const cap of [4, Infinity]) {
    for (const p of order) {
      if (out.length >= n) break;
      if (used.has(p.a.slug) || used.has(p.b.slug)) continue;
      if (out.filter((o) => o.cat === p.cat).length >= cap) continue;
      used.add(p.a.slug); used.add(p.b.slug);
      out.push(rand() < 0.5 ? p : { cat: p.cat, a: p.b, b: p.a });
    }
  }
  return out;
}

export const winner = (p: GamePair): 'a' | 'b' => (p.a.views > p.b.views ? 'a' : 'b');

export interface Score { points: number; streak: number; bestStreakThisGame: number }
export const startScore = (): Score => ({ points: 0, streak: 0, bestStreakThisGame: 0 });
export function answer(s: Score, right: boolean): Score {
  const streak = right ? s.streak + 1 : 0;
  return { points: s.points + (right ? 1 : 0), streak, bestStreakThisGame: Math.max(s.bestStreakThisGame, streak) };
}

/** Best score and best streak, kept in this browser only. */
export interface Best { score: number; streak: number }
export const mergeBest = (b: Best, s: Score): Best => ({ score: Math.max(b.score, s.points), streak: Math.max(b.streak, s.bestStreakThisGame) });
export function readBest(raw: string | null): Best {
  try { const v = JSON.parse(raw ?? ''); return { score: Math.max(0, Math.min(ROUNDS, Number(v.score) || 0)), streak: Math.max(0, Number(v.streak) || 0) }; }
  catch { return { score: 0, streak: 0 }; }
}

export function verdictLine(points: number, n = ROUNDS): string {
  if (points === n) return 'Every one right.';
  if (points >= n * 0.8) return 'Sharp. You know what India reads on Wikipedia.';
  if (points >= n * 0.5) return 'Not bad. Some of these surprised us too.';
  return 'This week was full of surprises.';
}
