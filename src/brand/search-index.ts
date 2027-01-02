// The homepage search list, built at build time from the real tools (src/pdf/nav.ts), photo pages
// (src/photo/pages.ts) and presets (src/data/photo-specs.ts). Only the extra words are written here.
import { TOOLS } from '../pdf/nav';
import { PHOTO_PAGES } from '../photo/pages';
import { photoSpecs } from '../data/photo-specs';
import { kbRangeText } from '../photo/engine/plan';
import type { Entry } from './search';

/** Other words people use for each page (by path without the slash). */
const WORDS: Record<string, string> = {
  'word-to-pdf': 'doc docx convert',
  'pdf-to-word': 'doc docx convert edit editable',
  'merge-pdf': 'combine join',
  'split-pdf': 'extract separate pages',
  'organize-pdf': 'reorder order delete remove move pages',
  'rotate-pdf': 'turn sideways',
  'jpg-to-pdf': 'jpeg png image picture photo scan convert',
  'pdf-to-jpg': 'jpeg png image picture convert',
  'exam-photo-resizer': 'exam form resize kb size',
  'passport-size-photo': 'passport print white background',
  'pan-card-photo-resize': 'pan card',
  'uk-visa-photo': 'visa uk britain united kingdom',
  'us-visa-photo': 'visa us usa america united states',
  'signature-resize': 'sign resize kb compress reduce 10 20',
  'resize-image-in-kb': 'compress reduce shrink image picture photo size kb',
  'photo-and-signature-resize': 'both resize kb',
  'check-photo-for-exam': 'check verify test signature',
  'sat-photo-requirements': 'college board',
};
const KB_PAGE = 'compress reduce shrink image picture photo signature';

const slugOf = (path: string) => path.replace(/\/$/, '');

/** The entries, most useful first (ties in the results keep this order). */
export function searchIndex(url: (p: string) => string): Entry[] {
  const tools: Entry[] = TOOLS.map((t) => ({ n: t.name, h: url(`${t.slug}/`), g: 'PDF tool', k: `pdf ${WORDS[t.slug] ?? ''}` }));
  const photo: Entry[] = PHOTO_PAGES.map((p) => {
    const slug = slugOf(p.path);
    const exam = p.tool.lockExam ? p.tool.exam : undefined;
    const specs = exam ? photoSpecs.filter((s) => s.examId === exam) : [];
    const sizes = specs.filter((s) => s.kb).map((s) => `${s.label}: ${kbRangeText(s.kb!)}`).join(' · ');
    const extra = [
      WORDS[slug] ?? (/^resize-image-to-\d+kb$/.test(slug) ? KB_PAGE : ''),
      ...specs.map((s) => `${s.examName} ${s.label} ${s.upload.replace('-', ' ')}`),
      p.parent ? 'exam form' : '',
    ].join(' ');
    return { n: p.name, h: url(p.path), g: sizes || (p.parent ? 'Exam' : 'Photo tool'), k: `${exam ? '' : 'photo '}${extra}` };
  });
  const trends: Entry = { n: 'Trends', h: url('trends/'), g: 'What India is reading on Wikipedia', k: 'trending popular news wikipedia india rising' };
  const questions: Entry = { n: 'Questions', h: url('questions/'), g: 'Answers about every tool', k: 'faq help answers how why' };
  return [...tools.slice(0, 2), ...photo, ...tools.slice(2), trends, questions];
}
