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

test('word backup: adult content is blocked, disasters and crime are sensitive, elections are list only', () => {
  assert.equal(safetyOf(item('Pornhub'), block, noHide).safety, 'blocked');
  assert.equal(safetyOf(item('XNXX'), block, noHide).safety, 'blocked');
  assert.equal(safetyOf(item('2026 Mumbai floods'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('Murder of Someone'), block, noHide).safety, 'sensitive');
  assert.equal(safetyOf(item('2026 Bihar Legislative Assembly election'), block, noHide).safety, 'listOnly');
  assert.equal(safetyOf(item('भारत में 2027 के चुनाव'), block, noHide).safety, 'listOnly');
  assert.equal(safetyOf(item('ब्लू मूवी'), block, noHide).safety, 'blocked');
  assert.equal(safetyOf(item('Indian Premier League'), block, noHide).safety, 'ok');
  assert.equal(safetyOf(item('Middlesex'), block, noHide).safety, 'ok');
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

test('Main Page, Special pages and namespaces from each Wikipedia are dropped', async () => {
  const { cleanList } = await import('../../src/trends/sources/wikimedia.ts');
  const sites = {
    'en.wikipedia': { mainPage: 'Main_Page', namespaces: ['Talk', 'Special', 'Wikipedia'], checked: '2026-12-28' },
    'ta.wikipedia': { mainPage: 'முதற்_பக்கம்', namespaces: ['பேச்சு', 'சிறப்பு'], checked: '2026-12-28' },
  };
  const rows = ['en.wikipedia:Main_Page', 'en.wikipedia:Talk:India', 'en.wikipedia:India', 'ta.wikipedia:முதற்_பக்கம்', 'ta.wikipedia:பேச்சு:இந்தியா', 'ta.wikipedia:இந்தியா']
    .map((key) => ({ key, value: 1 }));
  const kept = cleanList({ list: 'wiki-in', rows }, sites, block).rows.map((r) => r.key);
  assert.deepEqual(kept, ['en.wikipedia:India', 'ta.wikipedia:இந்தியா']);
});

test('every language: English title from Wikidata and native words both catch sexual topics', () => {
  const bn = { slug: 'bn-q1', key: 'x', title: 'শিশু যৌনবৃত্তি' };
  assert.equal(safetyOf(bn, block, noHide).safety, 'blocked', 'Bengali word');
  assert.equal(safetyOf({ ...bn, title: 'কিছু একটা', desc: 'Child prostitution' }, block, noHide).safety, 'blocked', 'English title');
  assert.equal(safetyOf({ slug: 'kn', key: 'k', title: 'ಸಂಭೋಗ ಭಂಗಿಗಳು' }, block, noHide).safety, 'blocked');
  assert.equal(safetyOf({ slug: 'm', key: 'm', title: 'Matka gambling' }, block, noHide).safety, 'sensitive');
  assert.equal(safetyOf({ slug: 'p', key: 'p', title: 'Sussex' }, block, noHide).safety, 'ok', 'no false match inside English words');
});
