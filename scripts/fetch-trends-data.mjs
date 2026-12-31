// For builds outside GitHub Actions (Cloudflare Pages): copies latest.json and calls.json from the
// trends-data branch into data/trends/, where the Trends pages look by default. GitHub's own deploy
// checks the branch out instead. If the fetch fails, the build goes on and /trends/ says the data
// is not ready, so a Trends problem never blocks the PDF and photo tools.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
try {
  // The repo is public, so the plain address works even where the build's clone has no "origin".
  try { git('fetch', '--depth', '1', 'origin', 'trends-data'); }
  catch { git('fetch', '--depth', '1', 'https://github.com/aman74228/shongken-pdfword.git', 'trends-data'); }
  mkdirSync('data/trends', { recursive: true });
  for (const f of ['latest.json', 'calls.json']) {
    try { writeFileSync(`data/trends/${f}`, git('show', `FETCH_HEAD:data/trends/${f}`)); console.log(`trends data: ${f}`); }
    catch { if (f === 'latest.json') throw new Error('latest.json is missing on trends-data'); }
  }
} catch (e) {
  console.warn(`trends data not fetched (${e.message.split('\n')[0]}); /trends/ will say the data is not ready`);
}
