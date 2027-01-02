// Homepage search: the brief's test searches, run against the index in the built homepage.
// Run after a build: node --test tests/search.test.ts [dist]
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, search, type Entry } from '../src/brand/search.ts';

const dist = process.argv.find((a, i) => i > 1 && !a.startsWith('-') && !a.endsWith('.ts')) ?? 'dist';
const html = readFileSync(`${dist}/index.html`, 'utf8');
const raw = html.match(/<script type="application\/json" id="search-data">([\s\S]*?)<\/script>/)![1];
const list = JSON.parse(raw) as Entry[];
const index = prepare(list);
const names = (q: string) => search(index, q).map((e) => e.n);

test('the index has every tool and photo page, and links only to built pages', () => {
  assert.ok(list.length >= 30, `${list.length} entries`);
  for (const e of list) {
    const path = e.h.replace(/^\/shongken-pdfword\//, '').replace(/^\//, '');
    assert.doesNotThrow(() => readFileSync(`${dist}/${path}index.html`), `${e.n} → ${e.h}`);
  }
});
test('"sbi" finds SBI Clerk first', () => assert.equal(names('sbi')[0], 'SBI Clerk'));
test('"signature 20 kb" finds signature tools that make 20 KB', () => {
  const r = names('signature 20 kb');
  assert.ok(r.includes('Signature resize'), r.join(', '));
  assert.ok(r.includes('Resize image to 20 KB'), r.join(', '));
  assert.ok(r.includes('SSC'), r.join(', '));
});
test('"word" finds both Word converters first', () => assert.deepEqual(names('word').slice(0, 2), ['Word to PDF', 'PDF to Word']));
test('"visa" finds the US and UK visa pages', () => assert.deepEqual(new Set(names('visa')), new Set(['UK visa photo', 'US visa photo'])));
test('"xyz" finds nothing', () => assert.deepEqual(names('xyz'), []));
test('"20kb" and "compress" work', () => {
  assert.ok(names('20kb').includes('Resize image to 20 KB'));
  assert.equal(names('compress photo')[0], 'Resize image in KB');
});
test('"ssc photo" still finds SSC, whose line says it makes a signature', () => {
  const r = search(index, 'ssc photo');
  assert.equal(r[0].n, 'SSC');
  assert.match(r[0].g, /Signature/);
});
test('"questions" and "faq" find the questions page', () => {
  assert.equal(names('questions')[0], 'Questions');
  assert.equal(names('faq')[0], 'Questions');
});
