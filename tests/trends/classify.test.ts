// Category mapping, safety filtering, hiding, slugs and the Wikipedia non-article filter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categorise, safetyOf, hasKeyword, type CategoryMap, type Blocklist, type HideList } from '../../src/trends/classify.ts';
import { isNonArticle } from '../../src/trends/sources/wikimedia.ts';
import { slugFor, latinSlug } from '../../src/trends/slug.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url), 'utf8'));
const map: CategoryMap = read('trend-categories.json');
const block: Blocklist = read('trend-blocklist.json');
const noHide: HideList = { slugs: [], keys: [] };
const item = (title: string, extra: object = {}) => ({ slug: latinSlug(title), key: title.replace(/ /g, '_'), title, ...extra });

test('keywords match whole words only', () => {
  assert.ok(hasKeyword('ChatGPT and AI tools', 'ai'));
  assert.ok(!hasKeyword('Mumbai', 'ai'));
  assert.ok(!hasKeyword('Bihar', 'ai'));
  assert.ok(hasKeyword('Indian_Premier_League', 'premier league'));
  assert.ok(hasKeyword('नीट परीक्षा', 'परीक्षा'));
});

test('categories from title keywords, Wikipedia categories and YouTube categories', () => {
  assert.equal(categorise(item('ChatGPT'), map), 'ai-tech');
  assert.equal(categorise(item('Virat Kohli', { wikiCats: ['Indian cricketers', 'Living people'] }), map), 'sport');
  assert.equal(categorise(item('Pushpa 3', { wikiCats: ['2026 films', 'Telugu-language films'] }), map), 'culture');
  assert.equal(categorise(item('NEET', { desc: 'Medical entrance exam in India' }), map), 'jobs-exams');
  assert.equal(categorise(item('Sensex', { wikiCats: ['Indian stock market indices'] }), map), 'money');
  assert.equal(categorise(item('Some song video', { ytCategory: '10' }), map), 'culture');
  assert.equal(categorise(item('Taj Mahal', { wikiCats: ['Mausoleums in India'] }), map), 'other');
});

test('an override wins over every rule', () => {
  const m = { ...map, overrides: { chatgpt: 'money' as const } };
  assert.equal(categorise(item('ChatGPT'), m), 'money');
});

test('adult content is blocked; deaths, disasters, crime and elections are sensitive', () => {
  assert.equal(safetyOf(item('Pornhub', { wikiCats: ['Pornographic websites'] }), block, noHide).safety, 'blocked');
  assert.equal(safetyOf(item('2026 Mumbai floods'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('Some Actor', { wikiCats: ['2026 deaths'] }), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('2026 Bihar Legislative Assembly election'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('Murder of Someone'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('Indian Premier League'), block, noHide).safety, 'ok');
});

test('the hide list wins; the allow list rescues a mistaken match', () => {
  assert.equal(safetyOf(item('ChatGPT'), block, { slugs: ['chatgpt'], keys: [] }).safety, 'hidden');
  assert.equal(safetyOf(item('ChatGPT'), block, { slugs: [], keys: ['ChatGPT'] }).safety, 'hidden');
  assert.equal(safetyOf(item('War 2'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('War 2'), { ...block, allow: ['war-2'] }, noHide).safety, 'ok');
  assert.equal(safetyOf(item('War 2'), { ...block, allow: ['war-2'] }, { slugs: ['war-2'], keys: [] }).safety, 'hidden');
});

test('Main Page, Special pages and other namespaces are not articles', () => {
  for (const t of ['Main_Page', 'Special:Search', 'मुखपृष्ठ', 'विशेष:खोज', 'File:X.jpg', '-']) assert.ok(isNonArticle(t, block), t);
  for (const t of ['India', 'Pushpa_2:_The_Rule', 'भारत']) assert.ok(!isNonArticle(t, block), t);
});

test('slugs are readable, prefixed by list, and stable for Indian scripts', () => {
  assert.equal(slugFor('wiki-in', 'en.wikipedia:Pushpa_2:_The_Rule', 'Pushpa 2: The Rule'), 'pushpa-2-the-rule');
  assert.equal(slugFor('wiki-in', 'hi.wikipedia:भारत', 'भारत', 'Q668'), 'hi-q668');
  assert.equal(slugFor('wiki-hi', 'भारत', 'भारत', 'Q668'), 'hi-q668');
  assert.match(slugFor('wiki-ta', 'இந்தியா', 'இந்தியா'), /^ta-[0-9a-z]{7}$/);
  assert.equal(slugFor('wiki-ta', 'இந்தியா', 'இந்தியா'), slugFor('wiki-ta', 'இந்தியா', 'இந்தியா'));
  assert.equal(slugFor('yt-in', 'dQw4w9WgXcQ', 'Some video'), 'yt-dqw4w9wgxcq');
});

test('a Wikipedia item without category data is "unchecked" and kept out', async () => {
  const { buildTrends } = await import('../../src/trends/build.ts');
  const { dateRange } = await import('../../src/trends/math.ts');
  const d = dateRange('2026-12-28', 35).map((date) => ({ date, fetchedAt: '', lists: [{ list: 'wiki-in', rows: [{ key: 'en.wikipedia:Some_Person', value: 50000 }, { key: 'en.wikipedia:ChatGPT', value: 50000 }] }] }));
  const meta = { 'en.wikipedia:ChatGPT': { cats: ['Chatbots'], checked: '2026-12-28' } };
  const { out, report } = buildTrends(d, { categories: map, blocklist: block, hide: noHide }, meta);
  assert.deepEqual(out.trends.map((t) => t.title), ['ChatGPT']);
  assert.ok(report.dropped.some((x) => x.key === 'en.wikipedia:Some_Person' && /no Wikipedia categories/.test(x.why)));
});

test('Hindi words are caught; talk pages and unreviewed languages are kept out', async () => {
  assert.equal(safetyOf(item('ब्लू मूवी'), block, noHide).safety, 'blocked');
  assert.equal(safetyOf(item('भारत में 2027 के चुनाव'), block, noHide).safety, 'sensitive');
  assert.ok(isNonArticle('वार्ता:कुछ', block));
  const { buildTrends } = await import('../../src/trends/build.ts');
  const { dateRange } = await import('../../src/trends/math.ts');
  const rows = [
    { key: 'ta.wikipedia:இந்தியா', value: 50000 },
    { key: 'hi.wikipedia:भारत', value: 50000 },
    { key: 'hi.wikipedia:Odd_page', value: 50000 },
  ];
  const d = dateRange('2026-12-28', 35).map((date) => ({ date, fetchedAt: '', lists: [{ list: 'wiki-in', rows }] }));
  const meta = {
    'ta.wikipedia:இந்தியா': { cats: ['நாடுகள்'], checked: '2026-12-28', ns: 0 },
    'hi.wikipedia:भारत': { cats: ['देश'], checked: '2026-12-28', ns: 0 },
    'hi.wikipedia:Odd_page': { cats: [], checked: '2026-12-28', ns: 1 },
  };
  const { out, report } = buildTrends(d, { categories: map, blocklist: block, hide: noHide }, meta);
  assert.deepEqual(out.trends.map((t) => t.title), ['भारत']);
  assert.ok(report.dropped.some((x) => x.key.startsWith('ta.') && /ta words not reviewed/.test(x.why)));
  assert.ok(report.dropped.some((x) => x.key === 'hi.wikipedia:Odd_page' && x.why === 'not an article'));
});
