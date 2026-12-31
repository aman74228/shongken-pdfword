// The game: fair pairs, no topic twice, mixed categories, right scoring, safe stored values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePool, pickRounds, rng, winner, answer, startScore, mergeBest, readBest, ROUNDS, MIN_RATIO } from '../../src/trends/game.ts';

const items = [
  ...Array.from({ length: 16 }, (_, i) => ({ slug: `c${i}`, title: `Film ${i}`, views: 20000 * (i + 1), cat: 'culture' })),
  ...Array.from({ length: 6 }, (_, i) => ({ slug: `s${i}`, title: `Player ${i}`, views: 30000 * 2 ** i, cat: 'sport' })),
  { slug: 'x1', title: 'Close A', views: 100000, cat: 'money' },
  { slug: 'x2', title: 'Close B', views: 110000, cat: 'money' },
];

test('pairs are from one category and never too close to call', () => {
  const pool = makePool(items);
  assert.ok(pool.length > 30);
  const cat = Object.fromEntries(items.map((i) => [i.slug, i.cat]));
  for (const p of pool) {
    assert.equal(cat[p.a.slug], cat[p.b.slug]);
    assert.ok(Math.max(p.a.views, p.b.views) / Math.min(p.a.views, p.b.views) >= MIN_RATIO);
  }
  assert.ok(!pool.some((p) => p.cat === 'money'), '100,000 v 110,000 is left out');
});

test('a game has 10 rounds, no topic twice, at most 4 from one category when possible', () => {
  for (let seed = 1; seed < 30; seed++) {
    const r = pickRounds(makePool(items), rng(seed));
    assert.equal(r.length, ROUNDS);
    const slugs = r.flatMap((p) => [p.a.slug, p.b.slug]);
    assert.equal(new Set(slugs).size, slugs.length);
  }
  const sportHeavy = pickRounds(makePool(items), rng(7));
  assert.ok(sportHeavy.filter((p) => p.cat === 'sport').length <= 3, 'sport has only 6 topics, so 3 pairs at most');
  assert.deepEqual(pickRounds(makePool(items), rng(3)), pickRounds(makePool(items), rng(3)), 'same seed, same game');
  // The answer is not always on one side.
  const sides = new Set(Array.from({ length: 20 }, (_, s) => pickRounds(makePool(items), rng(s + 1)).map(winner).join('')));
  assert.ok([...sides].some((x) => x.includes('a') && x.includes('b')));
});

test('a small week makes a shorter game, never a repeated topic', () => {
  const r = pickRounds(makePool(items.slice(0, 5)), rng(1));
  assert.ok(r.length <= 2);
});

test('scoring and the best score kept on the device', () => {
  let s = startScore();
  for (const ok of [true, true, false, true, true, true]) s = answer(s, ok);
  assert.deepEqual(s, { points: 5, streak: 3, bestStreakThisGame: 3 });
  assert.deepEqual(mergeBest({ score: 7, streak: 2 }, s), { score: 7, streak: 3 });
  assert.deepEqual(readBest('not json'), { score: 0, streak: 0 });
  assert.deepEqual(readBest('{"score":99,"streak":-4}'), { score: ROUNDS, streak: 0 });
});
