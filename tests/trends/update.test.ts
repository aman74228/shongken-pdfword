// The whole daily job on saved sample data: a dry run writes nothing; a real run writes the files,
// and a second run fetches nothing new. Storage housekeeping (13 months, YouTube 30 days).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, tidy } from '../../src/trends/store.ts';
import { topRising } from '../../src/trends/build.ts';

const root = new URL('../..', import.meta.url).pathname;
const run = (data: string, ...extra: string[]) =>
  execFileSync(process.execPath, ['scripts/trends/update.ts', '--fixtures', 'tests/trends/fixtures', '--today', '2026-12-30', '--data', data, ...extra], { cwd: root, encoding: 'utf8', env: { ...process.env, YOUTUBE_API_KEY: '' } });
const files = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir, { recursive: true }).map(String) : []);

test('dry run fetches and computes but writes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  const out = run(dir, '--dry-run');
  assert.deepEqual(files(dir), []);
  assert.match(out, /dry run: nothing written/);
  assert.match(out, /YouTube: skipped/);
  assert.match(out, /Pushpa 3 \[wiki-in\] New/);
  assert.match(out, /Would write: .*latest\.json/);
});

test('a real run writes daily files and latest.json with the expected trends', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  run(dir);
  const latest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));
  const by = (t: string) => latest.trends.find((x: any) => x.title === t);
  assert.equal(by('Indian Premier League').growth, 200);
  assert.equal(by('Indian Premier League').category, 'sport');
  assert.equal(by('ChatGPT').category, 'ai-tech');
  assert.equal(by('Pushpa 3').isNew, true);
  for (const gone of ['Main Page', 'Special:Search', 'Pornhub', '2026 Mumbai floods', 'One Day Thing', 'Small topic']) assert.equal(by(gone), undefined, gone);
  assert.equal(latest.lastDate['wiki-in'], '2026-12-28');
  assert.ok(topRising(latest).every((t) => t.safety === 'ok'));
  assert.equal(files(join(dir, 'daily')).length, 39);
  assert.ok(existsSync(join(dir, 'article-meta.json')));
  // Second run: nothing new to fetch, data unchanged.
  const again = run(dir);
  assert.match(again, /Wikipedia: 1 day\(s\) to fetch/); // only 2026-12-29, which is not published yet
  assert.match(again, /Days fetched: none/);
});

test('if every fetch fails, the previous latest.json is kept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  run(dir);
  const before = readFileSync(join(dir, 'latest.json'), 'utf8');
  // An empty fixtures folder answers 404 to everything, like a source that is down.
  const empty = mkdtempSync(join(tmpdir(), 'empty-'));
  execFileSync(process.execPath, ['scripts/trends/update.ts', '--fixtures', empty, '--today', '2027-03-30', '--data', dir], { cwd: root, encoding: 'utf8' });
  const after = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));
  assert.deepEqual(after.trends, JSON.parse(before).trends);
});

test('housekeeping: YouTube rows go after 30 days; days older than 13 months become monthly totals', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  mkdirSync(join(dir, 'daily'));
  const day = (date: string) => ({ date, fetchedAt: '', lists: [{ list: 'wiki-in', rows: [{ key: 'en.wikipedia:A', value: 10 }] }, { list: 'yt-in', rows: [{ key: 'v', value: 5, meta: { title: 't' } }] }] });
  for (const d of ['2025-11-01', '2025-11-02', '2026-11-01', '2026-12-29']) writeFileSync(join(dir, 'daily', `${d}.json`), JSON.stringify(day(d)));
  tidy(openStore(dir), '2026-12-30');
  assert.deepEqual(files(join(dir, 'daily')).sort(), ['2026-11-01.json', '2026-12-29.json']);
  const nov = JSON.parse(readFileSync(join(dir, 'daily', '2026-11-01.json'), 'utf8'));
  assert.deepEqual(nov.lists.map((l: any) => l.list), ['wiki-in'], 'YouTube rows removed after 30 days');
  const recent = JSON.parse(readFileSync(join(dir, 'daily', '2026-12-29.json'), 'utf8'));
  assert.equal(recent.lists.length, 2);
  const month = JSON.parse(readFileSync(join(dir, 'monthly', '2025-11.json'), 'utf8'));
  assert.deepEqual(month.days, ['2025-11-01', '2025-11-02']);
  assert.equal(month.lists['wiki-in']['en.wikipedia:A'], 20);
  assert.equal(month.lists['yt-in'], undefined, 'YouTube data is never summarised');
});

test('a day whose lists failed is fetched again on the next run', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  mkdirSync(join(dir, 'daily'));
  writeFileSync(join(dir, 'daily', '2026-12-28.json'), JSON.stringify({ date: '2026-12-28', fetchedAt: '', lists: [{ list: 'wiki-in', rows: [] }], failed: ['wiki-hi'] }));
  const out = run(dir, '--backfill', '2');
  assert.match(out, /Wikipedia: 2 day\(s\) to fetch/);
  const day = JSON.parse(readFileSync(join(dir, 'daily', '2026-12-28.json'), 'utf8'));
  assert.equal(day.failed, undefined);
  assert.ok(day.lists.some((l: any) => l.list === 'wiki-hi'));
});

test('when the rules leave nothing, latest.json is emptied rather than keeping old items', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trends-'));
  run(dir);
  // Every article's categories are now missing, so every Wikipedia item is "unchecked".
  writeFileSync(join(dir, 'article-meta.json'), '{}');
  execFileSync(process.execPath, ['scripts/trends/update.ts', '--offline', '--today', '2026-12-30', '--data', dir], { cwd: root, encoding: 'utf8' });
  const latest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));
  assert.deepEqual(latest.trends, []);
});
