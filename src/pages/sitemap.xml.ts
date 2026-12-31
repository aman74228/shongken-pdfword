// XML sitemap: every public page, built from the same lists as the menus. The engine test page
// and 404 are left out.
import type { APIRoute } from 'astro';
import { SITE_URL, TRENDS_GAME } from '../../site.config.mjs';
import { url } from '../lib/url';
import { TOOLS, INFO_PAGES } from '../pdf/nav';
import { PHOTO_PAGES } from '../photo/pages';
import { loadSiteData, pageTrends, pageSlug, loadCalls, gameItems } from '../trends/site';
import { makePool, ROUNDS } from '../trends/game';

export const GET: APIRoute = () => {
  // Trends: the main page, the method, and only trend pages with Aman's note (the rest are noindex).
  const td = loadSiteData();
  const noted = td ? pageTrends(td.out).filter((t) => td.notes[t.slug]).map((t) => `trends/${pageSlug(t)}/`) : [];
  const paths = ['', ...TOOLS.map((t) => `${t.slug}/`), ...INFO_PAGES.map((p) => `${p.slug}/`), ...PHOTO_PAGES.map((p) => p.path), 'trends/', 'trends/methodology/', ...(td && TRENDS_GAME && makePool(gameItems(td.out)).length >= ROUNDS ? ['trends/game/'] : []), ...(loadCalls() ? ['trends/calls/'] : []), ...noted];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${new URL(url(p), SITE_URL).href}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
