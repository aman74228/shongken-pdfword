// Wikidata rules: deaths in the last 60 days, disasters and elections through the type tree,
// politicians, adult content and categories. Same rules for every language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judge, typeClosure, missingTypes, factsFrom, siteId, type WdFacts, type WdType } from '../../src/trends/wikidata.ts';

const rules = JSON.parse(readFileSync(new URL('../../data/trend-wikidata.json', import.meta.url), 'utf8'));
const T = (label: string, parents: string[] = []): WdType => ({ label, parents, checked: '2026-12-28' });
const types: Record<string, WdType> = {
  Q5: T('human'), Q11424: T('film'), Q8068: T('flood', ['Q8065']), Q8065: T('natural disaster', ['Q3839081']), Q3839081: T('disaster'),
  Q900100: T('municipal election', ['Q40231']), Q40231: T('election'), Q7278: T('political party'),
  // Cuba's real chain: communist state → communist dictatorship → one-party dictatorship …
  Q6256: T('country'), Q7275: T('state'), Q515: T('city'), Q3624078: T('sovereign state', ['Q7275', 'Q6256']),
  Q849866: T('communist state', ['Q7275', 'Q117405807']), Q117405807: T('communist dictatorship', ['Q117405789']),
  Q117405789: T('one-party dictatorship', ['Q7278']), Q1549591: T('big city', ['Q515']), Q107390: T('federated state', ['Q7275']),
};
const f = (x: Partial<WdFacts>): WdFacts => ({ qid: 'Q1', types: [], occupations: [], checked: '2026-12-28', ...x });
const today = '2026-12-28';

test('type tree: a flood is a natural disaster is a disaster', () => {
  assert.ok(typeClosure(['Q8068'], types).has('Q3839081'));
  assert.deepEqual(missingTypes([f({ types: ['Q8068', 'Q999'] })], types), ['Q999']);
});

test('death in the last 60 days hides a person; an old death does not', () => {
  assert.equal(judge(f({ types: ['Q5'], died: '2026-12-20' }), rules, types, today).safety, 'sensitive');
  assert.equal(judge(f({ types: ['Q5'], died: '2026-10-01' }), rules, types, today).safety, 'ok');
  assert.equal(judge(f({ types: ['Q5'], died: '1950-03-01' }), rules, types, today).safety, 'ok');
});

test('disasters are sensitive; elections, parties and politicians are list only', () => {
  assert.equal(judge(f({ types: ['Q8068'] }), rules, types, today).safety, 'sensitive');
  assert.equal(judge(f({ types: ['Q900100'] }), rules, types, today).safety, 'listOnly');
  assert.equal(judge(f({ types: ['Q7278'] }), rules, types, today).safety, 'listOnly');
  assert.equal(judge(f({ types: ['Q5'], occupations: ['Q82955'] }), rules, types, today).safety, 'listOnly');
  assert.equal(judge(f({ types: ['Q5'], party: true }), rules, types, today).safety, 'listOnly');
});

test('adult content is hidden', () => {
  assert.equal(judge(f({ types: ['Q185529'] }), rules, types, today).safety, 'hidden');
  assert.equal(judge(f({ types: ['Q5'], occupations: ['Q488111'] }), rules, types, today).safety, 'hidden');
});

test('categories from Wikidata types and occupations', () => {
  assert.equal(judge(f({ types: ['Q11424'] }), rules, types, today).category, 'culture');
  assert.equal(judge(f({ types: ['Q5'], occupations: ['Q12299841'] }), rules, types, today).category, 'sport');
  assert.equal(judge(f({ types: ['Q5'], occupations: ['Q82955'] }), rules, types, today).category, undefined);
});

test('reading an entity, and site ids', () => {
  const e = { id: 'Q7', claims: {
    P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
    P106: [{ mainsnak: { datavalue: { value: { id: 'Q33999' } } } }],
    P570: [{ mainsnak: { datavalue: { value: { time: '+2026-12-20T00:00:00Z' } } } }],
    P102: [{ mainsnak: { datavalue: { value: { id: 'Q10230' } } } }],
  } };
  assert.deepEqual(factsFrom(e, today), { qid: 'Q7', types: ['Q5'], occupations: ['Q33999'], died: '2026-12-20', party: true, has: ['P102'], v: 2, checked: today });
  const withEn = factsFrom({ id: 'Q8', sitelinks: { bnwiki: { title: 'x' }, enwiki: { title: 'Child prostitution' } }, claims: { P1399: [{}] } }, today);
  assert.equal(withEn.en, 'Child prostitution');
  assert.deepEqual(withEn.has, ['P1399']);
  assert.equal(siteId('en.wikipedia'), 'enwiki');
  assert.equal(siteId('hi.wikipedia'), 'hiwiki');
});

test('a conviction on Wikidata leaves a person out', () => {
  assert.equal(judge(f({ types: ['Q5'], has: ['P1399'] }), rules, types, today).safety, 'sensitive');
});

test('a "YYYY deaths" category added on Wikipedia in the last 60 days hides a person Wikidata has not updated', async () => {
  assert.equal(judge(f({ types: ['Q5'], deathCat: { cat: '2026 deaths', added: '2026-12-28' } }), rules, types, today).safety, 'sensitive');
  assert.equal(judge(f({ types: ['Q5'], deathCat: { cat: '2026 deaths', added: '2026-09-01' } }), rules, types, today).safety, 'ok');
  const { fetchDeathCats, deathCategories } = await import('../../src/trends/deaths.ts');
  assert.deepEqual(deathCategories('2027-01-01'), ['Category:2027 deaths', 'Category:2026 deaths']);
  const { makeHttp } = await import('../../src/trends/http.ts');
  let asked = '';
  const http = makeHttp({ userAgent: 'x', minGapMs: 0, fetcher: async (url: string) => {
    asked = url;
    return { status: 200, json: async () => ({ query: {
      normalized: [{ from: 'K._Jayakumar', to: 'K. Jayakumar' }],
      pages: [
        { title: 'K. Jayakumar', categories: [{ title: 'Category:2026 deaths', timestamp: '2026-12-27T14:02:11Z' }] },
        { title: 'Shah Rukh Khan' },
      ] } }) };
  } } as any);
  const got = await fetchDeathCats(http, ['K._Jayakumar', 'Shah Rukh Khan'], '2027-01-01');
  assert.deepEqual(got, { 'K._Jayakumar': { cat: '2026 deaths', added: '2026-12-27' } });
  assert.equal(new URL(asked).searchParams.get('clcategories'), 'Category:2027 deaths|Category:2026 deaths');
});

test('Cuba is a place: category Other, allowed in highlights, not politics', () => {
  const v = judge(f({ qid: 'Q241', types: ['Q3624078', 'Q849866', 'Q6256'] }), rules, types, today);
  assert.deepEqual(v, { safety: 'ok', category: 'other', place: true });
});

test('no country, state or city is ever classed as a political party', () => {
  const places = [['Q6256'], ['Q3624078'], ['Q7275'], ['Q107390'], ['Q515'], ['Q1549591'], ['Q849866']];
  const extras: Partial<WdFacts>[] = [
    {}, { types: ['Q7278'] }, { types: ['Q40231'] }, { types: ['Q11424'] }, { occupations: ['Q82955'] },
    { party: true }, { has: ['P102'] },
  ];
  for (const p of places) for (const x of extras) {
    const v = judge(f({ ...x, types: [...p, ...(x.types ?? [])] }), rules, types, today);
    const what = `${p} + ${JSON.stringify(x)}`;
    assert.equal(v.safety, 'ok', what);
    assert.equal(v.category, 'other', what);
    assert.equal(v.place, true, what);
    assert.doesNotMatch(v.reason ?? '', /part(y|ies)/, what);
  }
  // And the rule cannot quietly go missing from Aman's file.
  assert.deepEqual(Object.keys(rules.places.types).sort(), ['Q515', 'Q6256', 'Q7275']);
});
