// robots.txt. While INDEXABLE is off (temporary link), search engines are asked to stay out;
// once it is on, everything is open except the engine test page, and the sitemap is listed.
// Note: robots.txt only counts at the root of a domain, so this matters once the site moves to its .com.
import type { APIRoute } from 'astro';
import { SITE_URL, INDEXABLE } from '../../site.config.mjs';
import { url } from '../lib/url';

export const GET: APIRoute = () => {
  const body = INDEXABLE
    ? `User-agent: *\nDisallow: ${url('word-to-pdf/lab/')}\n\nSitemap: ${new URL(url('sitemap.xml'), SITE_URL).href}\n`
    : `User-agent: *\nDisallow: /\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
