// Sources with a fake network: the Wikimedia filters, and YouTube skipping without a key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeHttp, type Fetcher } from '../../src/trends/http.ts';
import { fetchWikiDay } from '../../src/trends/sources/wikimedia.ts';
import { fetchYouTubeDay } from '../../src/trends/sources/youtube.ts';

const block = JSON.parse(readFileSync(new URL('../../data/trend-blocklist.json', import.meta.url), 'utf8'));
const fixture = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));

test('Wikipedia India list keeps only Wikipedia articles and drops non-articles', async () => {
  const seen: string[] = [];
  const fetcher: Fetcher = async (url, init) => {
    seen.push(init?.headers?.['User-Agent'] ?? '');
    if (url.includes('top-per-country/IN')) return { status: 200, json: async () => fixture('wiki-in-2026-12-28.json') };
    if (url.includes('/top/hi.wikipedia/')) return { status: 200, json: async () => fixture('wiki-hi-2026-12-28.json') };
    return { status: 404, json: async () => null };
  };
  const http = makeHttp({ userAgent: 'ShongkenTrends/test (contact page)', fetcher });
  const { lists, failed } = await fetchWikiDay(http, '2026-12-28');
  assert.deepEqual(failed, []);
  const keys = lists.find((l) => l.list === 'wiki-in')!.rows.map((r) => r.key);
  assert.ok(keys.includes('en.wikipedia:India'));
  assert.ok(!keys.some((k) => /commons/.test(k)), 'only Wikipedia projects');
  // Non-articles are dropped afterwards by cleanList, with each wiki's own namespace names.
  const { cleanList } = await import('../../src/trends/sources/wikimedia.ts');
  const clean = cleanList(lists.find((l) => l.list === 'wiki-in')!, {}, block).rows.map((r) => r.key);
  assert.ok(!clean.some((k) => /Main_Page|Special:/.test(k)));
  assert.equal(lists.length, 2, 'wikis that answer 404 are skipped, not failed');
  assert.ok(seen.every((ua) => ua.startsWith('ShongkenTrends/')), 'every request names us');
});

test('a failing list is reported, and the others still load', async () => {
  const fetcher: Fetcher = async (url) =>
    url.includes('top-per-country') ? { status: 403, json: async () => null } : { status: 200, json: async () => fixture('wiki-hi-2026-12-28.json') };
  const { lists, failed } = await fetchWikiDay(makeHttp({ userAgent: 'x', fetcher }), '2026-12-28');
  assert.deepEqual(failed, ['wiki-in']);
  assert.ok(lists.length >= 1);
});

test('YouTube is skipped cleanly without a key, and makes no request', async () => {
  let calls = 0;
  const http = makeHttp({ userAgent: 'x', fetcher: async () => { calls++; return { status: 500, json: async () => null }; } });
  const r = await fetchYouTubeDay(http, undefined);
  assert.equal(r.skipped, true);
  assert.equal(calls, 0);
});

test('YouTube with a key reads the chart, and errors never show the key', async () => {
  const key = 'SECRET-KEY-123';
  const video = { id: 'abc123', snippet: { title: 'A song', channelTitle: 'A channel', categoryId: '10', thumbnails: { medium: { url: 'https://i.ytimg.com/vi/abc123/mqdefault.jpg' } } }, statistics: { viewCount: '5000' } };
  const logs: string[] = [];
  const fetcher: Fetcher = async (url) => (url.includes('videoCategoryId=17') ? { status: 403, json: async () => ({}) } : { status: 200, json: async () => ({ items: [video] }) });
  const r = await fetchYouTubeDay(makeHttp({ userAgent: 'x', fetcher, log: (m) => logs.push(m) }), key);
  assert.equal(r.skipped, false);
  assert.deepEqual(r.failed, ['yt-in-17']);
  const row = r.lists.find((l) => l.list === 'yt-in')!.rows[0];
  assert.equal(row.key, 'abc123');
  assert.equal(row.value, 5000);
  assert.equal(row.meta!.thumb, 'https://i.ytimg.com/vi/abc123/mqdefault.jpg');
  assert.ok(!JSON.stringify(r).includes(key) && !logs.join().includes(key));
});

test('the Wikimedia token goes only to Wikimedia hosts, and never into errors', async () => {
  const seen: Record<string, string | undefined> = {};
  const fetcher: Fetcher = async (url, init) => { seen[new URL(url).hostname] = init?.headers?.Authorization; return { status: 403, json: async () => null }; };
  const token = 'TOKEN-ABC';
  const wm = (u: string) => /^https:\/\/([a-z-]+\.wikipedia\.org|wikimedia\.org|www\.wikidata\.org)\//.test(u);
  const http = makeHttp({ userAgent: 'x', fetcher, authFor: (u) => (wm(u) ? { Authorization: `Bearer ${token}` } : undefined) });
  const errors: string[] = [];
  for (const u of ['https://wikimedia.org/api/x', 'https://www.wikidata.org/w/api.php', 'https://www.googleapis.com/youtube/v3/videos'])
    await http.getJson(u, 'label').catch((e: Error) => errors.push(e.message));
  assert.equal(seen['wikimedia.org'], `Bearer ${token}`);
  assert.equal(seen['www.wikidata.org'], `Bearer ${token}`);
  assert.equal(seen['www.googleapis.com'], undefined);
  assert.ok(!errors.join().includes(token));
});
