// Run: npm run test:specs
// Fails if any preset lacks an official source, a quote or a check date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoSpecs } from '../../src/data/photo-specs.ts';

// Exam bodies and government sites we accept as sources (rule 11).
// Add a domain only after confirming it belongs to the exam body or government.
const OFFICIAL = [
  /\.gov\.in$/,
  /\.nic\.in$/,
  /^gate\d{4}\.iitm\.ac\.in$/,
  /^(www\.)?nta\.ac\.in$/,
  /^tinpan\.proteantech\.in$/,
  /^(www\.)?pan\.utiitsl\.com$/,
  /^sbi\.bank\.in$/,
  /^(www\.)?ibps\.in$/,
  /^(www\.)?sbi\.co\.in$/,
  /^www\.gov\.uk$/, // UK government (visa photo rules)
  /^travel\.state\.gov$/, // US Department of State (visa photo rules)
];

const today = new Date().toISOString().slice(0, 10);

test('ids are unique', () => {
  const ids = photoSpecs.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

for (const s of photoSpecs) {
  test(`${s.id}: has official sources`, () => {
    assert.ok(s.sources.length > 0, 'no source');
    for (const src of s.sources) {
      const url = new URL(src.url);
      assert.equal(url.protocol, 'https:', `${src.url} is not https`);
      assert.ok(
        OFFICIAL.some((re) => re.test(url.hostname)),
        `${url.hostname} is not on the official source list`,
      );
      assert.ok(src.document.trim(), 'document name missing');
      assert.ok(src.page.trim(), 'page missing');
      assert.ok(src.quote.trim().length >= 20, 'quote missing or too short');
      assert.ok(
        src.noticeYear === 'undated' || (Number.isInteger(src.noticeYear) && src.noticeYear >= 2020),
        'notice year missing',
      );
      assert.match(src.checked, /^\d{4}-\d{2}-\d{2}$/, 'check date missing');
      assert.ok(src.checked <= today, 'check date is in the future');
    }
  });

  test(`${s.id}: numbers are sane`, () => {
    assert.ok(s.formats.length > 0, 'no format');
    if (s.upload !== 'print-photo') {
      assert.ok(s.kb || s.size?.unit === 'px', 'uploads need a kB range or an exact pixel size');
    }
    if (s.kb) assert.ok(s.kb.max > 0 && (s.kb.min === undefined || (s.kb.min > 0 && s.kb.min < s.kb.max)), 'kB range is wrong');
    if (s.minPx && s.maxPx) {
      assert.ok(s.minPx.width <= s.maxPx.width && s.minPx.height <= s.maxPx.height, 'pixel range is wrong');
    }
    if (s.aspect) assert.ok(s.aspect.min > 0 && s.aspect.min <= s.aspect.max, 'aspect range is wrong');
    if (s.coverage) assert.ok(s.coverage.min > 0 && s.coverage.max <= 100, 'coverage is wrong');
    if (s.status === 'conflict') assert.ok(s.notes?.length, 'a conflict must explain itself in notes');
  });

  test(`${s.id}: every kB number appears in a quote`, () => {
    if (!s.kb) return;
    const text = s.sources.map((x) => x.quote).join(' ');
    for (const n of [s.kb.min, s.kb.max].filter((n): n is number => n !== undefined)) {
      // A limit written in MB ("6MB") is stored as kB × 1000.
      const mb = n % 1000 === 0 && new RegExp(`\\b${n / 1000}\\s*MB`).test(text);
      assert.ok(mb || new RegExp(`\\b${n}\\s*[kK][bB]`).test(text) || new RegExp(`\\b${n}\\b`).test(text), `${n} kB not found in any quote`);
    }
  });
}
