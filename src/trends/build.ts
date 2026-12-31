// Turns daily data into the trend list every page reads (latest.json).
import type { DayFile, Trend, TrendsOutput, CategoryId, Safety } from './types.ts';
import { computeList, risingOrder } from './math.ts';
import { categorise, safetyOf, type Blocklist, type CategoryMap, type HideList } from './classify.ts';
import { judge, type WdFacts, type WdRules, type WdType } from './wikidata.ts';
import { slugFor } from './slug.ts';
import { titleOf, projectOf } from './sources/wikimedia.ts';

export interface Rules {
  categories: CategoryMap;
  blocklist: Blocklist;
  hide: HideList;
  wikidata: WdRules;
}

export interface Wd {
  /** "project:Title" → facts. */
  facts: Record<string, WdFacts>;
  types: Record<string, WdType>;
}

export interface Dropped { list: string; key: string; title: string; last7: number; gain: number; why: string; kind: 'volume' | 'one-day' | 'adult' | 'hidden' | 'sensitive' | 'unchecked' | 'not-article' }

export interface BuildReport {
  /** Items left out and why, for reports and for checking the rules. */
  dropped: Dropped[];
  baseCoverage: Record<string, number>;
}

/** The strictest of two verdicts wins. */
const ORDER: (Safety | 'hidden')[] = ['ok', 'listOnly', 'unchecked', 'sensitive', 'blocked', 'hidden'];
const worst = <T extends { safety: Safety | 'hidden' }>(a: T, b: T) => (ORDER.indexOf(b.safety) > ORDER.indexOf(a.safety) ? b : a);

export function buildTrends(days: DayFile[], rules: Rules, wd: Wd, now = new Date().toISOString(), stale: string[] = []): { out: TrendsOutput; report: BuildReport } {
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
      const isYt = list.startsWith('yt');
      const title = isYt ? (s.meta?.title ?? s.key) : titleOf(list, s.key).replace(/_/g, ' ');
      const drop = (kind: Dropped['kind'], why: string) => report.dropped.push({ list, key: s.key, title, last7: s.last7, gain: s.gain, why, kind });
      if (s.dropped === 'low-volume') { drop('volume', 'under the minimum views'); continue; }
      if (s.dropped === 'one-day') {
        // Adult titles keep that reason, so reports never print them.
        const w = safetyOf({ slug: '', key: s.key, title }, rules.blocklist, rules.hide);
        if (w.safety === 'blocked') drop('adult', w.reason ?? 'adult content');
        else drop('one-day', s.risingDays ? `up on ${s.risingDays} day only (needs 2)` : 'no day clearly above normal');
        continue;
      }

      const facts = isYt ? undefined : wd.facts[`${projectOf(list, s.key)}:${titleOf(list, s.key)}`];
      let slug = slugFor(list, s.key, title, facts?.qid);
      if (used.has(slug)) slug = `${slug}-${list}`;
      used.add(slug);
      // The English Wikipedia title (from Wikidata) is checked too, so English words cover every language.
      const item = { slug, key: s.key, title, desc: facts?.en?.replace(/_/g, ' '), ytCategory: s.meta?.ytCategory };

      // Words are the backup: they apply to everything. Wikidata decides for Wikipedia items.
      let v: { safety: Safety | 'hidden'; reason?: string; category?: CategoryId } = safetyOf(item, rules.blocklist, rules.hide);
      if (facts?.qid && rules.hide.qids?.includes(facts.qid)) v = { safety: 'hidden', reason: 'hidden by hand (trend-hide.json)' };
      if (!isYt) {
        const today = (lastDate[list] ?? now).slice(0, 10);
        v = facts ? worst(v, judge(facts, rules.wikidata, wd.types, today)) : worst(v, { safety: 'unchecked', reason: 'no Wikidata item found' });
      }
      if (v.safety === 'hidden') { drop('hidden', v.reason ?? 'hidden'); continue; }
      if (v.safety === 'blocked') { drop('adult', v.reason ?? 'adult content'); continue; }
      if (v.safety === 'sensitive') { drop('sensitive', v.reason ?? 'sensitive'); continue; }
      if (v.safety === 'unchecked') { drop('unchecked', v.reason ?? 'not checked'); continue; }

      const fromWd = !isYt && facts ? judge(facts, rules.wikidata, wd.types, (lastDate[list] ?? now).slice(0, 10)).category : undefined;
      const meta = { ...(s.meta ?? {}), ...(facts?.qid ? { qid: facts.qid } : {}) };
      trends.push({
        slug, list, key: s.key, title,
        category: rules.categories.overrides[slug] ?? fromWd ?? categorise(item, rules.categories),
        safety: v.safety, safetyReason: v.reason,
        last7: s.last7, prev28: s.prev28, growth: s.growth, gain: s.gain, isNew: s.isNew, risingDays: s.risingDays, rank: s.rank,
        series: s.series,
        ...(Object.keys(meta).length ? { meta } : {}),
      });
    }
  }
  return { out: { generatedAt: now, lastDate, stale, trends }, report };
}

/** Rising items for highlights, the game and Trend Calls: 'ok' only, never politics. */
export function topRising(out: TrendsOutput, opts: { category?: CategoryId; list?: string; limit?: number; includeListOnly?: boolean } = {}): Trend[] {
  return out.trends
    .filter((t) => (t.safety === 'ok' || (opts.includeListOnly && t.safety === 'listOnly')) && (!opts.category || t.category === opts.category) && (!opts.list || t.list === opts.list))
    .filter((t) => t.gain > 0 && (t.isNew || (t.growth ?? 0) > 0))
    .sort(risingOrder)
    .slice(0, opts.limit ?? 10);
}
