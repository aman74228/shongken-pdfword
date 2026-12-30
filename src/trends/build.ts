// Turns daily data into the trend list every page reads (data/trends/latest.json).
import type { DayFile, Trend, TrendsOutput, CategoryId } from './types.ts';
import { computeList, risingOrder } from './math.ts';
import { categorise, safetyOf, type Blocklist, type CategoryMap, type HideList } from './classify.ts';
import { slugFor } from './slug.ts';
import { titleOf, projectOf, type ArticleMeta } from './sources/wikimedia.ts';
import { TREND } from './config.ts';

export interface Rules {
  categories: CategoryMap;
  blocklist: Blocklist;
  hide: HideList;
}

export interface BuildReport {
  /** Items left out and why, for the Phase report and for Aman to check the filters. */
  dropped: { list: string; key: string; why: string }[];
  baseCoverage: Record<string, number>;
}

export function buildTrends(days: DayFile[], rules: Rules, articleMeta: Record<string, ArticleMeta>, now = new Date().toISOString(), stale: string[] = []): { out: TrendsOutput; report: BuildReport } {
  const lists = [...new Set(days.flatMap((d) => d.lists.map((l) => l.list)))].sort();
  const trends: Trend[] = [];
  const report: BuildReport = { dropped: [], baseCoverage: {} };
  const lastDate: Record<string, string> = {};
  const used = new Set<string>();

  for (const list of lists) {
    const ls = computeList(days, list);
    if (!ls) continue;
    lastDate[list] = ls.lastDate;
    report.baseCoverage[list] = ls.baseCoverage;
    for (const s of ls.stats) {
      if (s.dropped) { report.dropped.push({ list, key: s.key, why: s.dropped }); continue; }
      const isYt = list.startsWith('yt');
      const title = isYt ? (s.meta?.title ?? s.key) : titleOf(list, s.key).replace(/_/g, ' ');
      const am = isYt ? undefined : articleMeta[`${projectOf(list, s.key)}:${titleOf(list, s.key)}`];
      let slug = slugFor(list, s.key, title, am?.qid);
      if (used.has(slug)) slug = `${slug}-${list}`;
      used.add(slug);
      const facts = { slug, key: s.key, title, wikiCats: am?.cats, desc: am?.desc, ytCategory: s.meta?.ytCategory };
      let safe: { safety: string; reason?: string } = safetyOf(facts, rules.blocklist, rules.hide);
      if (!isYt && am?.ns !== undefined && am.ns !== 0) { report.dropped.push({ list, key: s.key, why: 'not an article' }); continue; }
      const lang = isYt ? '' : projectOf(list, s.key).split('.')[0];
      if (safe.safety === 'ok' && !isYt && !am) safe = { safety: 'unchecked', reason: 'no Wikipedia categories yet' };
      else if (safe.safety === 'ok' && !isYt && !TREND.reviewedLanguages.includes(lang)) safe = { safety: 'unchecked', reason: `${lang} words not reviewed yet` };
      if (safe.safety === 'hidden' || safe.safety === 'blocked' || ((safe.safety === 'sensitive' || safe.safety === 'unchecked') && !TREND.sensitiveInList)) {
        report.dropped.push({ list, key: s.key, why: safe.reason ?? safe.safety });
        continue;
      }
      const meta = { ...(s.meta ?? {}), ...(am?.desc ? { desc: am.desc } : {}), ...(am?.qid ? { qid: am.qid } : {}) };
      trends.push({
        slug, list, key: s.key, title,
        category: categorise(facts, rules.categories),
        safety: safe.safety as Trend['safety'], safetyReason: safe.reason,
        last7: s.last7, prev28: s.prev28, growth: s.growth, gain: s.gain, isNew: s.isNew, rank: s.rank,
        series: s.series,
        ...(Object.keys(meta).length ? { meta } : {}),
      });
    }
  }
  return { out: { generatedAt: now, lastDate, stale, trends }, report };
}

/** The top rising items, optionally for one category and list; never sensitive ones. */
export function topRising(out: TrendsOutput, opts: { category?: CategoryId; list?: string; limit?: number } = {}): Trend[] {
  return out.trends
    .filter((t) => t.safety === 'ok' && (!opts.category || t.category === opts.category) && (!opts.list || t.list === opts.list))
    .filter((t) => t.gain > 0 && (t.isNew || (t.growth ?? 0) > 0))
    .sort(risingOrder)
    .slice(0, opts.limit ?? 10);
}
