// XML sitemap: every public page, built from the same lists as the menus. The engine test page
// and 404 are left out.
import type { APIRoute } from 'astro';
import { SITE_URL } from '../../site.config.mjs';
import { url } from '../lib/url';
import { TOOLS, INFO_PAGES } from '../pdf/nav';
import { PHOTO_PAGES } from '../photo/pages';

export const GET: APIRoute = () => {
  const paths = ['', ...TOOLS.map((t) => `${t.slug}/`), ...INFO_PAGES.map((p) => `${p.slug}/`), ...PHOTO_PAGES.map((p) => p.path)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${new URL(url(p), SITE_URL).href}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
