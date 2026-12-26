// Build-time list of the open-source code and fonts the site sends to browsers, with licence
// texts read from node_modules, for the /licenses/ page. Runs only during the build (Node).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Licence { name: string; version?: string; licence: string; use: string; url?: string; text?: string; note?: string }

const root = process.cwd();
function findPkg(name: string, from: string): string | null {
  let d = from;
  for (;;) {
    const c = join(d, 'node_modules', name);
    if (existsSync(join(c, 'package.json'))) return c;
    const up = dirname(d);
    if (up === d) return null;
    d = up;
  }
}
const readText = (dir: string) => {
  const f = readdirSync(dir).find((n) => /^(licen[cs]e|copying)(\.(md|txt|markdown))?$/i.test(n));
  return f ? readFileSync(join(dir, f), 'utf8').trim() : undefined;
};
const repoUrl = (pj: any): string | undefined => {
  const r = typeof pj.repository === 'string' ? pj.repository : pj.repository?.url;
  const u = (pj.homepage as string | undefined) ?? r;
  if (!u) return `https://www.npmjs.com/package/${pj.name}`;
  const v = u.replace(/^git\+/, '').replace(/^(ssh:\/\/)?git@github\.com[:/]/, 'https://github.com/').replace(/^git:\/\//, 'https://')
    .replace(/\.git$/, '').replace(/^github:/, 'https://github.com/');
  return /^https?:\/\//.test(v) ? v : /^[\w.-]+\/[\w.-]+$/.test(v) ? `https://github.com/${v}` : `https://www.npmjs.com/package/${pj.name}`;
};

/** A package and everything it depends on (the parts bundled into the site). */
function tree(name: string, use: string, skip: string[] = []): Licence[] {
  const out: Licence[] = [];
  const seen = new Set<string>();
  const walk = (n: string, from: string, top: boolean) => {
    if (skip.includes(n) || n.startsWith('@types/')) return;
    const dir = findPkg(n, from);
    if (!dir || seen.has(dir)) return;
    seen.add(dir);
    const pj = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    out.push({ name: pj.name, version: pj.version, licence: String(pj.license ?? 'See text'), use: top ? use : `Part of ${name}`, url: repoUrl(pj), text: readText(dir) });
    for (const d of Object.keys(pj.dependencies ?? {})) walk(d, dir, false);
  };
  walk(name, root, true);
  return out;
}

export function licences(): { code: Licence[]; fonts: Licence[] } {
  const code: Licence[] = [
    {
      name: 'LibreOffice (via @bentopdf/libreoffice-wasm)', version: '2.3.1', licence: 'MPL-2.0',
      use: 'Word to PDF converter, run inside your browser',
      url: 'https://www.npmjs.com/package/@bentopdf/libreoffice-wasm',
      note: 'Used without changes to its code. LibreOffice source code is available from libreoffice.org/about-us/source-code. The Mozilla Public License 2.0 text is at mozilla.org/MPL/2.0.',
    },
    ...tree('pdfjs-dist', 'Reads PDFs: PDF to Word, page previews, PDF to JPG').map((l) => (l.name === 'pdfjs-dist'
      ? { ...l, note: 'We changed the pdf.js worker file in two small ways: it passes on the “ActualText” of marked text (so Hindi and Gujarati read correctly), and it adds Promise.withResolvers for older Safari.' }
      : l)),
    ...tree('docx', 'Writes Word files: PDF to Word'),
    ...tree('pdf-lib', 'Rewrites PDFs: merge, split, reorder, rotate, JPG to PDF'),
    ...tree('coi-serviceworker', 'Lets the Word to PDF converter run in its own isolated space'),
    ...tree('docx-to-pdf-wasm', 'Light Word to PDF engine on the engine test page'),
    ...tree('motion', 'Page animations'),
    ...tree('lucide-static', 'The line icons (drawn into the pages when the site is built)'),
    ...tree('@mediapipe/tasks-vision', 'Photo tool: finds the person so the background can be made white, inside your browser'),
    {
      name: 'MediaPipe Selfie Segmentation model (selfie_segmenter.tflite)', licence: 'Apache-2.0',
      use: 'Photo tool: the small model that finds the person in a photo for the white background option',
      url: 'https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf',
      note: 'By Google (Tingbo Hou, Karthik Raveendran and others), May 2021. Used without changes and served from our own site. The model card states the Apache License, Version 2.0.',
    },
    ...tree('astro', 'Builds the site', Object.keys(JSON.parse(readFileSync(join(root, 'node_modules/astro/package.json'), 'utf8')).dependencies ?? {})),
  ];
  // jszip is offered under MIT or GPL-3.0; we use it under MIT.
  for (const l of code) if (l.name === 'jszip') l.note = 'Offered under MIT or GPL-3.0-or-later. We use it under MIT.';
  const fontDir = findPkg('@fontsource-variable/schibsted-grotesk', root)!;
  const interDir = findPkg('@fontsource-variable/inter', root)!;
  const fonts: Licence[] = [
    { name: 'Inter', licence: 'OFL-1.1', use: 'The site font (refreshed design)', url: 'https://rsms.me/inter/', text: readText(interDir) },
    { name: 'Schibsted Grotesk', licence: 'OFL-1.1', use: 'The site font', url: 'https://github.com/schibsted/schibsted-grotesk', text: readText(fontDir) },
    { name: 'Noto Sans Devanagari and Noto Sans Gujarati', licence: 'OFL-1.1', use: 'Added to Word to PDF so Hindi and Gujarati show correctly', url: 'https://notofonts.github.io/', text: readFileSync(join(root, 'public/fonts/noto/OFL.txt'), 'utf8').trim() },
    {
      name: 'Fonts included in LibreOffice', licence: 'Various free font licences',
      use: 'Used by the Word to PDF converter (for example Carlito, Caladea, Liberation, DejaVu, Linux Libertine, Gentium, Amiri, Alef and Culmus)',
      url: 'https://www.libreoffice.org/about-us/licenses/',
      note: 'These fonts come inside the LibreOffice package unchanged. Most use the SIL Open Font License or Apache-2.0; a few (Culmus) use the GPL with a font exception, which allows using them in documents. LibreOffice lists every font licence at the link.',
    },
  ];
  return { code, fonts };
}
