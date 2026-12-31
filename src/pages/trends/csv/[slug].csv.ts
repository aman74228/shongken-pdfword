// /trends/csv/[slug].csv: a trend's daily numbers, stamped with the source. Made at build.
import type { APIRoute } from 'astro';
import { SITE_URL } from '../../../../site.config.mjs';
import { url } from '../../../lib/url';
import { loadSiteData, pageTrends, pageSlug, csvFor, type Trend } from '../../../trends/site';

export function getStaticPaths() {
  const data = loadSiteData();
  if (!data) return [];
  return pageTrends(data.out).map((t) => ({ params: { slug: pageSlug(t) }, props: { t } }));
}

export const GET: APIRoute = ({ props }) => {
  const t = (props as { t: Trend }).t;
  const data = loadSiteData()!;
  const body = csvFor(t, data.firstDate[t.list], new URL(url(`trends/${pageSlug(t)}/`), SITE_URL).href);
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
};
