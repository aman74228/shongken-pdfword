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
const last = days.length - 1;
const recent = (i: number) => i >= days.length - 7;

// [project, article, views for day index i]
const IN: [string, string, (i: number) => number][] = [
  ['en.wikipedia', 'Main_Page', () => 900000],
  ['en.wikipedia', 'Special:Search', () => 400000],
  ['en.wikipedia', 'Talk:India', () => 90000],            // dropped by en.wikipedia's own namespace list
  ['commons.wikimedia', 'File:Example.jpg', () => 90000],
  ['en.wikipedia', 'India', () => 30000],
  ['en.wikipedia', 'Cuba', (i) => (recent(i) ? 20000 : 3000)],           // country and "communist state" → … → political party
  ['en.wikipedia', 'Indian_Premier_League', (i) => (recent(i) ? 15000 : 5000)],
  ['en.wikipedia', 'ChatGPT', (i) => (recent(i) ? 25000 : 10000)],
  ['en.wikipedia', 'Pushpa_3', (i) => (i >= days.length - 5 ? 50000 : 0)],
  ['en.wikipedia', 'One_Day_Thing', (i) => (i === last - 1 ? 400000 : 0)], // one big day: not a lasting rise
  ['en.wikipedia', '2026_Mumbai_floods', (i) => (recent(i) ? 40000 : 0)],  // Wikidata: flood
  ['en.wikipedia', 'Pornhub', () => 20000],                                 // word backup: adult
  ['en.wikipedia', 'Some_Actor', (i) => (recent(i) ? 60000 : 3000)],       // Wikidata: died 2026-12-20
  ['en.wikipedia', 'Late_Writer', (i) => (recent(i) ? 40000 : 3000)],      // no death on Wikidata yet; Wikipedia added "2026 deaths"
  ['en.wikipedia', 'Old_Poet', (i) => (recent(i) ? 30000 : 3000)],         // died 1950: fine
  ['en.wikipedia', 'A_Politician', (i) => (recent(i) ? 45000 : 4000)],     // Wikidata: politician → list only
  ['en.wikipedia', '2026_Town_municipal_election', (i) => (recent(i) ? 35000 : 0)], // municipal election ⊂ election
  ['en.wikipedia', 'Mystery_Page', (i) => (recent(i) ? 50000 : 2000)],     // no Wikidata item → unchecked
  ['en.wikipedia', 'Small_topic', () => 1000],
  ['en.wikipedia', 'Sensex', (i) => (recent(i) ? 6000 : 4000)],
  ['hi.wikipedia', 'भारत', () => 8000],
];
const HI: [string, (i: number) => number][] = [
  ['मुखपृष्ठ', () => 50000],
  ['विशेष:खोज', () => 20000],
  ['वार्ता:भारत', () => 15000],
  ['राष्ट्रीय_पात्रता_सह_प्रवेश_परीक्षा', (i) => (recent(i) ? 3000 : 600)],
  ['भारत', () => 4000],
];

days.forEach((date, i) => {
  const [y, m, d] = date.split('-');
  const inRows = IN.map(([project, article, f]) => ({ project, article, views_ceil: f(i) })).filter((a) => a.views_ceil > 0).sort((a, b) => b.views_ceil - a.views_ceil).map((a, r) => ({ ...a, rank: r + 1 }));
  writeFileSync(join(dir, `wiki-in-${date}.json`), JSON.stringify({ items: [{ country: 'IN', access: 'all-access', year: y, month: m, day: d, articles: inRows }] }));
  const hiRows = HI.map(([article, f]) => ({ article, views: f(i) })).sort((a, b) => b.views - a.views).map((a, r) => ({ ...a, rank: r + 1 }));
  writeFileSync(join(dir, `wiki-hi-${date}.json`), JSON.stringify({ items: [{ project: 'hi.wikipedia', access: 'all-access', year: y, month: m, day: d, articles: hiRows }] }));
  // The other Indian-language lists: one quiet article each, so every day is complete.
  for (const lang of ['bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml'])
    writeFileSync(join(dir, `wiki-${lang}-${date}.json`), JSON.stringify({ items: [{ project: `${lang}.wikipedia`, access: 'all-access', year: y, month: m, day: d, articles: [{ article: 'India', views: 100, rank: 1 }] }] }));
});

// siteinfo, as each Wikipedia answers it.
const site = (mainpage: string, ns: [number, string, string?][]) => ({ query: {
  general: { mainpage },
  namespaces: Object.fromEntries(ns.map(([id, name, canonical]) => [id, { id, name, ...(canonical ? { canonical } : {}) }])),
  namespacealiases: [],
} });
writeFileSync(join(dir, 'site-en.wikipedia.json'), JSON.stringify(site('Main Page', [[-1, 'Special', 'Special'], [0, ''], [1, 'Talk', 'Talk'], [2, 'User', 'User'], [4, 'Wikipedia', 'Project'], [6, 'File', 'File']])));
writeFileSync(join(dir, 'site-hi.wikipedia.json'), JSON.stringify(site('मुखपृष्ठ', [[-1, 'विशेष', 'Special'], [0, ''], [1, 'वार्ता', 'Talk'], [6, 'चित्र', 'File']])));

// Wikidata entities: items (by sitelink) and the types they point to.
const claim = (id: string) => ({ mainsnak: { datavalue: { value: { id } } } });
const item = (id: string, site: string, title: string, c: { P31?: string[]; P106?: string[]; P570?: string; P102?: boolean }) => [id, {
  id,
  sitelinks: { [site]: { site, title } },
  claims: {
    ...(c.P31 ? { P31: c.P31.map(claim) } : {}),
    ...(c.P106 ? { P106: c.P106.map(claim) } : {}),
    ...(c.P570 ? { P570: [{ mainsnak: { datavalue: { value: { time: `+${c.P570}T00:00:00Z` } } } }] } : {}),
    ...(c.P102 ? { P102: [claim('Q10230')] } : {}),
  },
}];
const type = (id: string, label: string, parents: string[] = []) => [id, { id, labels: { en: { value: label } }, claims: parents.length ? { P279: parents.map(claim) } : {} }];
writeFileSync(join(dir, 'wikidata.json'), JSON.stringify({ entities: Object.fromEntries([
  item('Q668', 'enwiki', 'India', { P31: ['Q6256'] }),
  item('Q241', 'enwiki', 'Cuba', { P31: ['Q849866', 'Q6256'] }),
  item('Q1199', 'enwiki', 'Indian Premier League', { P31: ['Q15991290'] }),
  item('Q115564437', 'enwiki', 'ChatGPT', { P31: ['Q7397'] }),
  item('Q900001', 'enwiki', 'Pushpa 3', { P31: ['Q11424'] }),
  item('Q900002', 'enwiki', '2026 Mumbai floods', { P31: ['Q8068'] }),
  item('Q900003', 'enwiki', 'Pornhub', { P31: ['Q35127'] }),
  item('Q900004', 'enwiki', 'Some Actor', { P31: ['Q5'], P106: ['Q33999'], P570: '2026-12-20' }),
  item('Q900008', 'enwiki', 'Late Writer', { P31: ['Q5'], P106: ['Q49757'] }),
  item('Q900005', 'enwiki', 'Old Poet', { P31: ['Q5'], P106: ['Q49757'], P570: '1950-03-01' }),
  item('Q900006', 'enwiki', 'A Politician', { P31: ['Q5'], P106: ['Q82955'], P102: true }),
  item('Q900007', 'enwiki', '2026 Town municipal election', { P31: ['Q900100'] }),
  item('Q4041', 'enwiki', 'Sensex', { P31: ['Q223371'] }),
  item('Q668', 'hiwiki', 'भारत', { P31: ['Q6256'] }).map((x, i) => (i === 0 ? 'Q668hi' : { ...(x as object), id: 'Q668', sitelinks: { hiwiki: { site: 'hiwiki', title: 'भारत' } } })),
  item('Q6980898', 'hiwiki', 'राष्ट्रीय पात्रता सह प्रवेश परीक्षा', { P31: ['Q1149474'] }),
  type('Q6256', 'country'), type('Q15991290', 'professional sports league'), type('Q7397', 'software'), type('Q11424', 'film'),
  type('Q8068', 'flood', ['Q8065']), type('Q8065', 'natural disaster', ['Q3839081']), type('Q3839081', 'disaster'),
  type('Q35127', 'website'), type('Q5', 'human'), type('Q33999', 'actor'), type('Q49757', 'poet'), type('Q82955', 'politician'),
  type('Q900100', 'municipal election', ['Q40231']), type('Q40231', 'election'), type('Q223371', 'stock market index'),
  type('Q849866', 'communist state', ['Q7275', 'Q117405789']), type('Q7275', 'state'), type('Q117405789', 'one-party dictatorship', ['Q7278']),
  type('Q1149474', 'standardized test'), type('Q7278', 'political party'), type('Q185529', 'pornographic film'), type('Q488111', 'pornographic actor'),
]) }));
// English Wikipedia's death categories, with the time each was added (see src/trends/deaths.ts).
writeFileSync(join(dir, 'death-cats.json'), JSON.stringify({
  'Late Writer': { title: 'Category:2026 deaths', timestamp: '2026-12-27T10:00:00Z' },
  'Old Poet': { title: 'Category:2026 deaths', timestamp: '2026-01-05T10:00:00Z' },
}));
console.log(`Wrote fixtures to ${dir}`);
