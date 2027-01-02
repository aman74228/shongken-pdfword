// "What next?": up to 3 links at the end of every tool page, photo page and Trends topic page.
// The rules are the data at the top of this file; WhatNext.astro draws them. No page has its own code.
//
// A rule is a list of targets, tried in order until 3 are found:
//   'word-to-pdf'   a page path without the slash (a PDF tool or a photo page)
//   '@signature'    the same exam's signature, if the exam has one (opens the page at #signature)
// A target that is the page itself, or not a real page, is skipped (a wrong path stops the build).
import { TOOLS, GRID_PHOTO_TOOLS, iconFor } from '../pdf/nav';
import { PHOTO_PAGES, pageByPath } from '../photo/pages';
import { photoSpecs } from '../data/photo-specs';
import { kbRangeText } from '../photo/engine/plan';

const RULES = {
  /** Pages with their own list. */
  pages: {
    'word-to-pdf': ['pdf-to-word', 'exam-photo-resizer', 'signature-resize'],
    'pdf-to-word': ['word-to-pdf', 'merge-pdf', 'exam-photo-resizer'],
    'merge-pdf': ['split-pdf', 'organize-pdf', 'jpg-to-pdf'],
    'split-pdf': ['merge-pdf', 'organize-pdf', 'pdf-to-jpg'],
    'organize-pdf': ['rotate-pdf', 'merge-pdf', 'split-pdf'],
    'rotate-pdf': ['organize-pdf', 'merge-pdf', 'pdf-to-word'],
    'jpg-to-pdf': ['merge-pdf', 'pdf-to-jpg', 'resize-image-in-kb'],
    'pdf-to-jpg': ['jpg-to-pdf', 'resize-image-in-kb', 'split-pdf'],
    'exam-photo-resizer': ['signature-resize', 'photo-and-signature-resize', 'word-to-pdf'],
    'signature-resize': ['exam-photo-resizer', 'resize-image-to-20kb', 'word-to-pdf'],
    'resize-image-in-kb': ['resize-image-to-20kb', 'resize-image-to-50kb', 'resize-image-to-100kb'],
    'photo-and-signature-resize': ['check-photo-for-exam', 'exam-photo-resizer', 'word-to-pdf'],
    'check-photo-for-exam': ['exam-photo-resizer', 'signature-resize', 'word-to-pdf'],
    'us-visa-photo': ['sat-photo-requirements', 'word-to-pdf', 'check-photo-for-exam'],
  } as Record<string, string[]>,
  /** Exam, visa and ID pages (a photo page locked to one preset). */
  preset: ['@signature', 'word-to-pdf', 'check-photo-for-exam'],
  /** Any other photo page. */
  photo: ['resize-image-in-kb', 'exam-photo-resizer', 'signature-resize', 'word-to-pdf'],
  /** Trends topic pages: "See all trends", then this many topics from the same category. */
  trendSameCategory: 2,
};

export interface NextLink { href: string; name: string; blurb: string; icon: string }

const examBlurb = (exam: string) => photoSpecs.filter((s) => s.examId === exam && s.kb).map((s) => `${s.label}: ${kbRangeText(s.kb!)}`).join(' · ');
const firstSentence = (t: string) => t.split(/(?<=\.)\s/)[0];

/** A page path (no slash) as a link, or undefined if it is not a page. */
function linkFor(slug: string): Omit<NextLink, 'href'> & { slug: string } | undefined {
  const tool = TOOLS.find((t) => t.slug === slug);
  if (tool) return { slug, name: tool.name, blurb: tool.blurb, icon: iconFor(slug) };
  const ph = pageByPath(`${slug}/`);
  if (!ph) return undefined;
  const blurb = (ph.parent && examBlurb(ph.tool.exam ?? '')) || GRID_PHOTO_TOOLS.find((t) => t.slug === slug)?.blurb || firstSentence(ph.description);
  return { slug, name: ph.name, blurb, icon: iconFor(slug) };
}

/** The links for a tool or photo page. `url` turns a site path into a link (it adds the base path). */
export function whatNextFor(path: string, url: (p: string) => string): NextLink[] {
  const self = path.replace(/\/$/, '');
  const page = pageByPath(path);
  const rule = RULES.pages[self] ?? (page?.tool.lockExam ? RULES.preset : RULES.photo);
  const out: NextLink[] = [];
  for (const target of rule) {
    if (out.length === 3) break;
    if (target === '@signature') {
      const exam = page?.tool.exam;
      const sig = exam && photoSpecs.find((s) => s.examId === exam && s.upload === 'signature');
      if (sig) out.push({ href: `${url(path)}#signature`, name: `${page!.name} signature`, blurb: `${sig.label}: ${sig.kb ? kbRangeText(sig.kb) : sig.formats.join(', ').toUpperCase()}`, icon: 'signature' });
      continue;
    }
    if (target === self) continue;
    const l = linkFor(target);
    if (!l) throw new Error(`"What next?" rule links to "${target}/", which is not a page.`);
    out.push({ href: url(`${target}/`), name: l.name, blurb: l.blurb, icon: l.icon });
  }
  return out;
}

export const TREND_SAME_CATEGORY = RULES.trendSameCategory;

/** Every page the rules could draw, for the test that checks them. */
export const ruledPaths = () => [...TOOLS.map((t) => `${t.slug}/`), ...PHOTO_PAGES.map((p) => p.path)];
