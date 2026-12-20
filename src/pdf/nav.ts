// The tools and pages, in one place, so the header, footer, homepage and sitemap agree.
// Only tools that work are listed (no "coming soon").
import { url } from '../lib/url';

export interface ToolLink { slug: string; name: string; blurb: string; from: string; to: string }

export const TOOLS: ToolLink[] = [
  { slug: 'word-to-pdf', name: 'Word to PDF', blurb: 'Turn a .docx or .doc into a PDF that looks the same.', from: 'DOCX', to: 'PDF' },
  { slug: 'pdf-to-word', name: 'PDF to Word', blurb: 'Turn a PDF back into a Word file you can edit.', from: 'PDF', to: 'DOCX' },
];

export function footerLinks() {
  return [
    { href: url(''), label: 'Home' },
    ...TOOLS.map((t) => ({ href: url(`${t.slug}/`), label: t.name })),
  ];
}
