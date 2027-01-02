// The /questions/ page: every FAQ the site already shows, grouped by section. Nothing is written
// here; the text comes from src/brand/faqs.ts (homepage, PDF tools) and src/photo/pages.ts.
// A question that appears with the same answer on several pages of one group is shown once,
// under "Common questions", so the page doesn't repeat itself.
import { HOME_FAQS, PDF_FAQS, type Faq } from './faqs';
import { TOOLS } from '../pdf/nav';
import { PHOTO_PAGES } from '../photo/pages';

export interface QSet { title: string; href?: string; items: Faq[] }
export interface QGroup { id: string; title: string; sets: QSet[] }

const key = (f: Faq) => `${f.q}\u0000${f.a}`;

function dedupe(sets: QSet[], commonTitle: string): QSet[] {
  const count = new Map<string, number>();
  for (const s of sets) for (const f of new Map(s.items.map((f) => [key(f), f])).values()) count.set(key(f), (count.get(key(f)) ?? 0) + 1);
  const seen = new Set<string>();
  const common: Faq[] = [];
  for (const s of sets) for (const f of s.items) if ((count.get(key(f)) ?? 0) > 1 && !seen.has(key(f))) { seen.add(key(f)); common.push(f); }
  const rest = sets.map((s) => ({ ...s, items: s.items.filter((f) => (count.get(key(f)) ?? 0) < 2) })).filter((s) => s.items.length);
  return common.length ? [{ title: commonTitle, items: common }, ...rest] : rest;
}

export function questionGroups(url: (p: string) => string): QGroup[] {
  const pdf = TOOLS.filter((t) => PDF_FAQS[t.slug]).map((t) => ({ title: t.name, href: url(`${t.slug}/`), items: PDF_FAQS[t.slug] }));
  const photo = PHOTO_PAGES.filter((p) => p.faqs.length).map((p) => ({ title: p.name, href: url(p.path), items: p.faqs }));
  return [
    { id: 'general', title: 'About Shongken', sets: [{ title: '', items: HOME_FAQS }] },
    { id: 'pdf', title: 'PDF tools', sets: dedupe(pdf, 'Common questions') },
    { id: 'photo', title: 'Photo, signature and exam tools', sets: dedupe(photo, 'Common questions') },
  ].filter((g) => g.sets.length);
}
