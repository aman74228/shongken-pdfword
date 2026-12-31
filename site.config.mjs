// The one place for where the site lives and whether search engines may index it.
// Today: GitHub Pages under a sub-path. Later: the root of a .com on Cloudflare Pages.
// Each value can be overridden at build time with an environment variable of the same name.

const env = (typeof process !== 'undefined' && process.env) || {};

export const SITE_URL = env.SITE_URL ?? 'https://aman74228.github.io';
export const BASE_PATH = env.BASE_PATH ?? '/shongken-pdfword/';
// Off while the site is on the temporary link: every page gets <meta name="robots" content="noindex">.
export const INDEXABLE = (env.INDEXABLE ?? 'false') === 'true';
// Trends game (/trends/game/). Off: the page is not built and nothing links to it. Aman turns it
// on after checking India's online gaming rules.
export const TRENDS_GAME = (env.TRENDS_GAME ?? 'false') === 'true';
