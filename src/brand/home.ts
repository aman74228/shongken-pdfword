// What the homepage links to, chosen from the site's real tool list (src/pdf/nav.ts) and photo
// pages (src/photo/pages.ts, built from src/data/photo-specs.ts). Only the order and the short
// card lines are written here: a slug that is not a real page stops the build.
import { TOOLS } from '../pdf/nav';
import { PHOTO_PAGES } from '../photo/pages';

export interface HomeLink { slug: string; name: string; blurb?: string }

const real = new Map<string, string>([
  ...TOOLS.map((t) => [t.slug, t.name] as [string, string]),
  ...PHOTO_PAGES.map((p) => [p.path.replace(/\/$/, ''), p.name] as [string, string]),
]);

function pick(slug: string, name?: string, blurb?: string): HomeLink {
  const found = real.get(slug);
  if (!found) throw new Error(`Homepage links to "${slug}/", which is not a page on the site.`);
  return { slug, name: name ?? found, blurb };
}

/** Chips under the search (6 at most). */
export const QUICK_CHIPS: HomeLink[] = [
  pick('word-to-pdf'),
  pick('pdf-to-word'),
  pick('exam-photo-resizer', 'Exam photo'),
  pick('signature-resize', 'Signature'),
  pick('us-visa-photo', 'US visa photo'),
  pick('exam-photo-resizer/sbi-clerk', 'SBI photo'),
];

/** "Pick a tool": the six cards. */
export const HOME_TOOLS: HomeLink[] = [
  pick('word-to-pdf', undefined, 'Keeps Hindi, Gujarati, ₹, bullets and page numbers.'),
  pick('pdf-to-word', undefined, 'Get editable text back from a PDF.'),
  pick('exam-photo-resizer', undefined, 'The exact size and KB your form asks for.'),
  pick('signature-resize', 'Signature resizer', 'Crop, clean and fit your signature to the limit.'),
  pick('passport-size-photo', undefined, 'A passport photo on a white background, ready to print.'),
  pick('resize-image-in-kb', undefined, 'Bring any picture under a KB limit.'),
];

const onCards = new Set(HOME_TOOLS.map((t) => t.slug));
/** Every other tool, as plain links under the cards, so nothing is hidden. */
export const MORE_PDF = TOOLS.filter((t) => !onCards.has(t.slug)).map((t) => pick(t.slug));
export const MORE_PHOTO = ['photo-and-signature-resize', 'check-photo-for-exam', 'uk-visa-photo', 'pan-card-photo-resize']
  .filter((s) => !onCards.has(s)).map((s) => pick(s));

/** "Resize for your exam": most-searched first, 12 at most. */
export const EXAM_CHIPS: HomeLink[] = [
  'exam-photo-resizer/sbi-clerk', 'exam-photo-resizer/ibps-clerk', 'exam-photo-resizer/ssc', 'exam-photo-resizer/neet',
  'exam-photo-resizer/jee-main', 'exam-photo-resizer/gds', 'exam-photo-resizer/cuet', 'exam-photo-resizer/gujarat-ojas',
  'exam-photo-resizer/tnpsc-group-4', 'exam-photo-resizer/gate', 'exam-photo-resizer/gpsc', 'us-visa-photo',
].slice(0, 12).map((s) => pick(s));
