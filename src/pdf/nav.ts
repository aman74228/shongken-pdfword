// The tools and pages, in one place, so the header, footer, homepage and sitemap agree.
// Only tools that work are listed (no "coming soon").
import { url } from '../lib/url';

export interface ToolLink { slug: string; name: string; blurb: string; from: string; to: string; tone: 'word' | 'pdf' | 'lavender' }

/** The two converters, shown large on the homepage. */
export const CONVERTERS: ToolLink[] = [
  { slug: 'word-to-pdf', name: 'Word to PDF', blurb: 'Turn a .docx or .doc into a PDF that looks the same.', from: 'DOCX', to: 'PDF', tone: 'word' },
  { slug: 'pdf-to-word', name: 'PDF to Word', blurb: 'Turn a PDF back into a Word file you can edit.', from: 'PDF', to: 'DOCX', tone: 'pdf' },
];

/** Page tools (Phase 4). */
export const PAGE_TOOLS: ToolLink[] = [
  { slug: 'merge-pdf', name: 'Merge PDF', blurb: 'Join several PDFs into one, in the order you choose.', from: 'PDF + PDF', to: 'PDF', tone: 'pdf' },
  { slug: 'split-pdf', name: 'Split PDF', blurb: 'Take out the pages you need, or one PDF per page.', from: 'PDF', to: 'PDFs', tone: 'lavender' },
  { slug: 'organize-pdf', name: 'Reorder pages', blurb: 'Move, remove and turn pages, then save.', from: 'PDF', to: 'PDF', tone: 'word' },
  { slug: 'rotate-pdf', name: 'Rotate PDF', blurb: 'Turn sideways pages the right way up.', from: 'PDF', to: 'PDF', tone: 'pdf' },
  { slug: 'jpg-to-pdf', name: 'JPG to PDF', blurb: 'Turn photos and scans into one PDF.', from: 'JPG', to: 'PDF', tone: 'lavender' },
  { slug: 'pdf-to-jpg', name: 'PDF to JPG', blurb: 'Save each page as a picture.', from: 'PDF', to: 'JPG', tone: 'word' },
];

export const TOOLS: ToolLink[] = [...CONVERTERS, ...PAGE_TOOLS];

export interface LinkGroup { title: string; links: { href: string; label: string }[] }

/** About, privacy and other site pages (Phase 5). */
export const INFO_PAGES = [
  { slug: 'about', name: 'About' },
  { slug: 'questions', name: 'Questions' },
  { slug: 'privacy', name: 'Privacy' },
  { slug: 'terms', name: 'Terms' },
  { slug: 'contact', name: 'Contact' },
  { slug: 'licenses', name: 'Licences' },
];

/** Shongken Photo pages in the footer (shared footer, approved by Aman). Full list: src/photo/pages.ts. */
export const PHOTO_LINKS = [
  { slug: 'exam-photo-resizer', name: 'Exam photo resizer' },
  { slug: 'passport-size-photo', name: 'Passport size photo' },
  { slug: 'uk-visa-photo', name: 'UK visa photo' },
  { slug: 'us-visa-photo', name: 'US visa photo' },
  { slug: 'signature-resize', name: 'Signature resize' },
  { slug: 'resize-image-in-kb', name: 'Resize image in KB' },
  { slug: 'check-photo-for-exam', name: 'Check photo for exam' },
];

/** The shared header's "Photo tools" menu (Aman, 23 Dec 2026). Every slug must be a page in src/photo/pages.ts. */
export const HEADER_PHOTO_TOOLS = [
  { slug: 'exam-photo-resizer', name: 'Exam photo resizer', blurb: 'Fit a photo to an exam form’s size and KB limit.' },
  { slug: 'passport-size-photo', name: 'Passport size photo', blurb: 'Make a passport photo on a white background.' },
  { slug: 'signature-resize', name: 'Signature resize', blurb: 'Clean up a photo of your signature and fit it to a form.' },
  { slug: 'resize-image-in-kb', name: 'Resize image in KB', blurb: 'Bring any picture under a KB limit.' },
  { slug: 'check-photo-for-exam', name: 'Check my photo', blurb: 'See if a photo or signature meets your exam’s rules.' },
];
export const HEADER_POPULAR = [
  { slug: 'exam-photo-resizer/neet', name: 'NEET' },
  { slug: 'exam-photo-resizer/jee-main', name: 'JEE Main' },
  { slug: 'exam-photo-resizer/ssc', name: 'SSC' },
  { slug: 'exam-photo-resizer/gds', name: 'GDS' },
  { slug: 'exam-photo-resizer/tnpsc-group-4', name: 'TNPSC Group 4' },
  { slug: 'exam-photo-resizer/gujarat-ojas', name: 'OJAS' },
  { slug: 'us-visa-photo', name: 'US visa' },
  { slug: 'uk-visa-photo', name: 'UK visa' },
];

export function footerGroups(): LinkGroup[] {
  const link = (t: { slug: string; name: string }) => ({ href: url(`${t.slug}/`), label: t.name });
  return [
    { title: 'Convert', links: [...CONVERTERS, ...PAGE_TOOLS.filter((t) => /jpg/.test(t.slug))].map(link) },
    { title: 'Edit pages', links: PAGE_TOOLS.filter((t) => !/jpg/.test(t.slug)).map(link) },
    { title: 'Photo and signature', links: PHOTO_LINKS.map(link) },
    { title: 'Shongken PDF', links: INFO_PAGES.map(link) },
  ];
}

/** One Lucide icon per tool, used the same way in the menu, the tool grid and the tool page header (UI refresh). */
export const TOOL_ICONS: Record<string, string> = {
  'word-to-pdf': 'file-output',
  'pdf-to-word': 'file-pen-line',
  'merge-pdf': 'combine',
  'split-pdf': 'scissors',
  'organize-pdf': 'layout-grid',
  'rotate-pdf': 'rotate-cw',
  'jpg-to-pdf': 'file-image',
  'pdf-to-jpg': 'images',
  'exam-photo-resizer': 'crop',
  'passport-size-photo': 'id-card',
  'signature-resize': 'signature',
  'resize-image-in-kb': 'file-down',
  'check-photo-for-exam': 'badge-check',
  'us-visa-photo': 'plane',
  'uk-visa-photo': 'plane',
  'photo-and-signature-resize': 'layers',
  'pan-card-photo-resize': 'credit-card',
};
export const iconFor = (slug: string) => TOOL_ICONS[slug] ?? (slug.startsWith('exam-photo-resizer/') ? 'graduation-cap' : 'file');

/** The homepage tool grid's photo group (UI refresh). */
export const GRID_PHOTO_TOOLS = [
  ...HEADER_PHOTO_TOOLS,
  { slug: 'photo-and-signature-resize', name: 'Photo and signature', blurb: 'Make both files for one form in one go.' },
];
