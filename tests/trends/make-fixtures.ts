// Writes synthetic API responses (in the real response formats) to tests/trends/fixtures/.
// They are made up, so tests never hit live APIs. Run: node tests/trends/make-fixtures.ts
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { dateRange } from '../../src/trends/math.ts';

export const FIXTURE_END = '2026-12-28';
const dir = join(import.meta.dirname, 'fixtures');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const days = dateRange(FIXTURE_END, 40);
const recent = (i: number) => i >= days.length - 7;

// [project, article, views for day index i]
const IN: [string, string, (i: number) => number][] = [
  ['en.wikipedia', 'Main_Page', () => 900000],
  ['en.wikipedia', 'Special:Search', () => 400000],
  ['commons.wikimedia', 'File:Example.jpg', () => 90000],
  ['en.wikipedia', 'India', () => 30000],
  ['en.wikipedia', 'Indian_Premier_League', (i) => (recent(i) ? 15000 : 5000)],
  ['en.wikipedia', 'ChatGPT', (i) => (recent(i) ? 25000 : 10000)],
  ['en.wikipedia', 'Pushpa_3', (i) => (i >= days.length - 5 ? 50000 : 0)],
  ['en.wikipedia', 'One_Day_Thing', (i) => (i === days.length - 2 ? 60000 : 0)],
  ['en.wikipedia', '2026_Mumbai_floods', (i) => (recent(i) ? 40000 : 0)],
  ['en.wikipedia', 'Pornhub', () => 20000],
  ['en.wikipedia', 'Small_topic', () => 1000],
  ['en.wikipedia', 'Sensex', (i) => (recent(i) ? 6000 : 4000)],
  ['hi.wikipedia', 'भारत', () => 8000],
];
const HI: [string, (i: number) => number][] = [
  ['मुखपृष्ठ', () => 50000],
  ['विशेष:खोज', () => 20000],
  ['राष्ट्रीय_पात्रता_सह_प्रवेश_परीक्षा', (i) => (recent(i) ? 3000 : 600)],
  ['भारत', () => 4000],
];

days.forEach((date, i) => {
  const [y, m, d] = date.split('-');
  const inRows = IN.map(([project, article, f]) => ({ project, article, views_ceil: f(i) })).filter((a) => a.views_ceil > 0).sort((a, b) => b.views_ceil - a.views_ceil).map((a, r) => ({ ...a, rank: r + 1 }));
  writeFileSync(join(dir, `wiki-in-${date}.json`), JSON.stringify({ items: [{ country: 'IN', access: 'all-access', year: y, month: m, day: d, articles: inRows }] }));
  const hiRows = HI.map(([article, f]) => ({ article, views: f(i) })).sort((a, b) => b.views - a.views).map((a, r) => ({ ...a, rank: r + 1 }));
  writeFileSync(join(dir, `wiki-hi-${date}.json`), JSON.stringify({ items: [{ project: 'hi.wikipedia', access: 'all-access', year: y, month: m, day: d, articles: hiRows }] }));
});

const page = (title: string, cats: string[], description?: string, qid?: string) => ({ title, categories: cats.map((c) => ({ title: `Category:${c}` })), ...(description ? { description } : {}), ...(qid ? { pageprops: { wikibase_item: qid } } : {}) });
writeFileSync(join(dir, 'meta-en.wikipedia.json'), JSON.stringify({ pages: [
  page('India', ['Countries in Asia'], 'Country in South Asia', 'Q668'),
  page('Indian Premier League', ['Indian Premier League', 'Twenty20 cricket leagues'], 'Professional Twenty20 cricket league in India', 'Q1199'),
  page('ChatGPT', ['Chatbots', 'Large language models'], 'Chatbot developed by OpenAI', 'Q115564437'),
  page('Pushpa 3', ['2026 films', 'Telugu-language films'], 'Indian Telugu-language film'),
  page('2026 Mumbai floods', ['2026 floods in India'], 'Floods in Mumbai'),
  page('Pornhub', ['Pornographic websites'], 'Pornographic video-sharing website'),
  page('Sensex', ['Indian stock market indices'], 'Stock market index of the BSE'),
] }));
writeFileSync(join(dir, 'meta-hi.wikipedia.json'), JSON.stringify({ pages: [
  page('भारत', ['एशिया के देश'], undefined, 'Q668'),
  page('राष्ट्रीय पात्रता सह प्रवेश परीक्षा', ['प्रवेश परीक्षाएँ'], 'मेडिकल प्रवेश परीक्षा', 'Q6980898'),
] }));
console.log(`Wrote ${days.length * 2 + 2} fixture files to ${dir}`);
