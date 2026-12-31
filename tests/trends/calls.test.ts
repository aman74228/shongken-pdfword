// Trend Calls: scored from the daily data, cut-off days handled honestly, Aman's verdict wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgeCall, scorecard, checkCalls, viewsRange, type Call } from '../../src/trends/calls.ts';
import type { DayFile } from '../../src/trends/types.ts';

// 7 days to 2027-01-07. "A" 10,000 a day. "B" 4,000 a day but below the cut-off (3,000) on 2 days.
const days = new Map<string, DayFile>();
for (let i = 1; i <= 7; i++) {
  const date = `2027-01-0${i}`;
  const rows = [{ key: 'A', value: 10000 }, ...(i <= 2 ? [] : [{ key: 'B', value: 4000 }]), { key: 'C', value: 3500 }, { key: 'cut', value: 3000 }];
  days.set(date, { date, fetchedAt: '', lists: [{ list: 'wiki-in', rows }] });
}
const call = (rule: Call['rule'], x: Partial<Call> = {}): Call => ({ id: 'c', made: '2026-12-30', claim: 'x', measure: 'y', check: '2027-01-07', rule, ...x });

test('a day below the cut-off counts as between 0 and the cut-off', () => {
  assert.deepEqual(viewsRange(days, 'wiki-in', 'B', [...days.keys()]), { lo: 20000, hi: 26000, missing: 2 });
  assert.equal(viewsRange(days, 'wiki-in', 'B', ['2027-01-08']), null);
});

test('beats, over and top are decided only when the numbers settle it', () => {
  assert.equal(judgeCall(call({ type: 'beats', list: 'wiki-in', a: 'A', b: 'B' }), days, '2027-01-07').status, 'right');
  assert.equal(judgeCall(call({ type: 'beats', list: 'wiki-in', a: 'B', b: 'A' }), days, '2027-01-07').status, 'wrong');
  // C 24,500 v B 20,000 to 26,000: cannot tell.
  assert.equal(judgeCall(call({ type: 'beats', list: 'wiki-in', a: 'C', b: 'B' }), days, '2027-01-07').status, 'undecided');
  assert.equal(judgeCall(call({ type: 'over', list: 'wiki-in', key: 'A', views: 50000 }), days, '2027-01-07').status, 'right');
  assert.equal(judgeCall(call({ type: 'over', list: 'wiki-in', key: 'B', views: 30000 }), days, '2027-01-07').status, 'wrong');
  assert.equal(judgeCall(call({ type: 'over', list: 'wiki-in', key: 'B', views: 22000 }), days, '2027-01-07').status, 'undecided');
  assert.equal(judgeCall(call({ type: 'top', list: 'wiki-in', key: 'B', n: 2 }), days, '2027-01-07').status, 'right');
  assert.equal(judgeCall(call({ type: 'top', list: 'wiki-in', key: 'C', n: 2 }), days, '2027-01-07').status, 'wrong');
  assert.equal(judgeCall(call({ type: 'top', list: 'wiki-in', key: 'Z', n: 3 }), days, '2027-01-07').status, 'wrong', 'not on a list of 4');
  const d = judgeCall(call({ type: 'beats', list: 'wiki-in', a: 'A', b: 'B' }), days, '2027-01-07').detail!;
  assert.match(d, /A: 70,000\. B: 20,000 to 26,000 \(below the list on 2 days\)/);
});

test('open until the check date has data; manual calls wait; Aman’s verdict wins', () => {
  assert.equal(judgeCall(call({ type: 'over', list: 'wiki-in', key: 'A', views: 1 }, { check: '2027-01-09' }), days, '2027-01-07').status, 'open');
  assert.equal(judgeCall(call({ type: 'manual' }), days, '2027-01-07').status, 'undecided');
  const r = judgeCall(call({ type: 'beats', list: 'wiki-in', a: 'A', b: 'B' }, { result: 'wrong' }), days, '2027-01-07');
  assert.deepEqual([r.status, r.by], ['wrong', 'aman']);
});

test('scorecard keeps wrong calls and leaves out withdrawn ones', () => {
  const s = scorecard([{ id: '1', status: 'right' }, { id: '2', status: 'wrong' }, { id: '3', status: 'right' }, { id: '4', status: 'open' }, { id: '5', status: 'withdrawn' }]);
  assert.deepEqual(s, { made: 4, decided: 3, right: 2, wrong: 1, accuracy: 67 });
  assert.equal(scorecard([]).accuracy, null);
});

test('file checks: dates, rules and no money', () => {
  const good = call({ type: 'beats', list: 'wiki-in', a: 'A', b: 'B' });
  assert.deepEqual(checkCalls([good]), []);
  assert.ok(checkCalls([good, good]).some((m) => /used twice/.test(m)));
  assert.ok(checkCalls([call({ type: 'top', list: 'wiki-in', key: 'A', n: 0 })]).length);
  assert.ok(checkCalls([{ ...good, claim: 'Bet ₹100 on this' }]).some((m) => /money/.test(m)));
  assert.ok(checkCalls([{ ...good, check: '2026-12-01' }]).some((m) => /after/.test(m)));
});

test('Aman’s real file is valid', () => {
  const file = JSON.parse(readFileSync(new URL('../../data/trend-calls.json', import.meta.url), 'utf8'));
  assert.deepEqual(checkCalls(file.calls), []);
});
