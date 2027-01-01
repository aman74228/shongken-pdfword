// Builds the github.io "we have moved" site, for after launch. Not deployed until Aman says so.
//   DOMAIN=https://shongken.com node scripts/make-redirect-site.mjs [dist] [out]
// Reads a normal github.io build (default dist/) to learn every page address, and writes out/
// (default dist-redirect/) with one tiny page per old page. Each one:
//   - sends the visitor to the same path on the .com at once, keeping ?query and #hash;
//   - has a canonical tag pointing there and noindex, so search engines move to the .com;
//   - first removes what the old site left in the visitor's browser on github.io: the Word to PDF
//     engine cache and its helper service worker (a short wait at most, then it goes anyway).
// 404.html does the same for any address we don't know, such as an old file link.
// robots.txt allows crawling, so search engines can see the redirects.
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const [dist = 'dist', out = 'dist-redirect'] = process.argv.slice(2);
const DOMAIN = (process.env.DOMAIN ?? '').replace(/\/$/, '');
if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(DOMAIN)) throw new Error('Set DOMAIN, e.g. DOMAIN=https://shongken.com');
const BASE = '/shongken-pdfword/';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const pages = walk(dist).map((f) => relative(dist, f).split('\\').join('/')).filter((f) => f.endsWith('index.html'));
if (!pages.length) throw new Error(`No pages in ${dist}: run the normal build first`);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// Clears the old site's engine cache and service worker, then moves on. `to` is worked out in the page.
const go = `function go(to){var done=false;function leave(){if(!done){done=true;location.replace(to+location.search+location.hash)}}
setTimeout(leave,400);var jobs=[];
try{if(window.caches)jobs.push(caches.keys().then(function(k){return Promise.all(k.map(function(n){return caches.delete(n)}))}))}catch(e){}
try{if(navigator.serviceWorker)jobs.push(navigator.serviceWorker.getRegistrations().then(function(r){return Promise.all(r.map(function(x){return x.unregister()}))}))}catch(e){}
Promise.all(jobs).then(leave,leave)}`;

const page = (target, script) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Shongken has moved</title>
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1">
${target ? `<link rel="canonical" href="${esc(target)}">\n<noscript><meta http-equiv="refresh" content="0; url=${esc(target)}"></noscript>\n` : ''}<style>body{font:17px/1.6 system-ui,sans-serif;color:#191919;max-width:36rem;margin:15vh auto;padding:0 24px}a{color:#6E3BEA}</style>
<script>${go}${script}</script>
</head><body>
<p>Shongken has moved to <a id="to" href="${esc(target || DOMAIN + '/')}">${esc((target || DOMAIN + '/').replace(/^https:\/\//, ''))}</a>. Taking you there now.</p>
</body></html>
`;

rmSync(out, { recursive: true, force: true });
for (const rel of pages) {
  const path = rel.slice(0, -'index.html'.length); // '' for the homepage, 'merge-pdf/' etc.
  const target = `${DOMAIN}/${path}`;
  mkdirSync(join(out, path), { recursive: true });
  writeFileSync(join(out, rel), page(target, `go(${JSON.stringify(target)})`));
}
// Unknown address: same path on the .com (GitHub Pages serves this file for every missing one).
writeFileSync(join(out, '404.html'), page('', `go(${JSON.stringify(DOMAIN + '/')}+location.pathname.replace(/^\\/shongken-pdfword\\/?/,''))`));
writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nAllow: /\n');
// Old visitors of Word to PDF have this service worker; a version that removes itself replaces it.
mkdirSync(join(out, 'word-to-pdf'), { recursive: true });
writeFileSync(join(out, 'word-to-pdf/coi-serviceworker.js'),
  "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));\n");
writeFileSync(join(out, '.nojekyll'), '');
console.log(`${pages.length} redirect pages written to ${out}/ for ${DOMAIN}`);
