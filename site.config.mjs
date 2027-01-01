// The one place for where the site lives and whether search engines may index it.
//
// ONE SWITCH: SITE_TARGET.
//   'github' (default): https://aman74228.github.io/shongken-pdfword/, always noindex, robots.txt
//                       blocks everything. This stays true on github.io forever, even after the move.
//   'domain':           the root of DOMAIN, indexable, sitemap in robots.txt, contact hello@DOMAIN.
// Set it on Cloudflare Pages as an environment variable (SITE_TARGET=domain, DOMAIN=https://….com),
// or run `npm run build:cloudflare`. The build stops if DOMAIN is missing or not a plain https address.

const env = (typeof process !== 'undefined' && process.env) || {};

// The .com, once bought, e.g. 'https://shongken.com' (no slash at the end).
export const DOMAIN = env.DOMAIN ?? '';
export const SITE_TARGET = env.SITE_TARGET ?? 'github';
if (!['github', 'domain'].includes(SITE_TARGET)) throw new Error(`SITE_TARGET must be "github" or "domain", not "${SITE_TARGET}"`);
const onDomain = SITE_TARGET === 'domain';
if (onDomain && !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(DOMAIN)) {
  throw new Error('SITE_TARGET is "domain", so DOMAIN must be set, for example DOMAIN=https://shongken.com');
}

export const SITE_URL = onDomain ? DOMAIN : 'https://aman74228.github.io';
export const BASE_PATH = onDomain ? '/' : '/shongken-pdfword/';
// github.io: every page gets <meta name="robots" content="noindex"> and robots.txt blocks all.
export const INDEXABLE = onDomain;
// hello@ works only once email forwarding is set up on the domain (see docs/launch/CHECKLIST.md).
// Cloudflare Web Analytics (Aman, 1 Jan 2027): on for the .com only. Cloudflare adds its own small
// script to each page; it counts visits without cookies. This lets our security policy allow it and
// makes the Privacy page describe it. Set CF_ANALYTICS=false if it is switched off in Cloudflare.
export const CF_ANALYTICS = onDomain && env.CF_ANALYTICS !== 'false';
export const CONTACT_EMAIL = onDomain ? `hello@${new URL(DOMAIN).hostname}` : 'aman74228@gmail.com';
// Trends game (/trends/game/). Off: the page is not built and nothing links to it. Aman turns it
// on after checking India's online gaming rules.
export const TRENDS_GAME = (env.TRENDS_GAME ?? 'false') === 'true';
