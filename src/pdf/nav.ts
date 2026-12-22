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

export function footerGroups(): LinkGroup[] {
  const link = (t: { slug: string; name: string }) => ({ href: url(`${t.slug}/`), label: t.name });
  return [
    { title: 'Convert', links: [...CONVERTERS, ...PAGE_TOOLS.filter((t) => /jpg/.test(t.slug))].map(link) },
    { title: 'Edit pages', links: PAGE_TOOLS.filter((t) => !/jpg/.test(t.slug)).map(link) },
    { title: 'Photo and signature', links: PHOTO_LINKS.map(link) },
    { title: 'Shongken PDF', links: INFO_PAGES.map(link) },
  ];
}
