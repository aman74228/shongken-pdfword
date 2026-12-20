// Looks inside a Word file before converting, so problems and likely losses are found
// before the 74 MB converter loads, and the user hears about them before downloading (rule 6).

import { precheckWord, type PrecheckProblem } from '../../lib/engines/precheck';
import { listZip, readZipText } from '../../lib/zip';

export type WordProblem = PrecheckProblem | 'locked' | 'too-large' | 'wrong-type';

/** Largest file we accept. Set from testing: see docs/phase-2/REPORT.md. */
export const MAX_BYTES = 30 * 1024 * 1024;

export interface Inspection {
  problem?: WordProblem;
  ext: 'docx' | 'doc';
  /** Plain-language notes about what may change in the PDF. Shown before and after converting. */
  notes: string[];
}

// Fonts the converter has, or has a same-size stand-in for (Carlito for Calibri, and so on).
const COVERED = [
  'calibri', 'calibri light', 'cambria', 'cambria math', 'arial', 'arial narrow', 'helvetica', 'times new roman', 'times',
  'courier new', 'courier', 'symbol', 'wingdings', 'opensymbol', 'liberation', 'dejavu', 'noto', 'carlito', 'caladea',
  'linux libertine', 'linux biolinum', 'gentium', 'rubik', 'amiri', 'alef', 'david', 'miriam', 'frank ruehl',
  // Hindi and Gujarati fonts are drawn with the Noto fonts we add.
  'mangal', 'nirmala ui', 'aparajita', 'kokila', 'utsaah', 'shruti', 'lata', 'sanskrit text',
];
const isCovered = (f: string) => {
  const n = f.toLowerCase().trim();
  return COVERED.some((c) => n === c || n.startsWith(c + ' ') || n.startsWith(c));
};

// Scripts that have no font in the converter yet.
const MISSING_SCRIPTS: [RegExp, string][] = [
  [/[\u0980-\u09FF]/, 'Bengali'],
  [/[\u0A00-\u0A7F]/, 'Punjabi (Gurmukhi)'],
  [/[\u0B00-\u0B7F]/, 'Odia'],
  [/[\u0B80-\u0BFF]/, 'Tamil'],
  [/[\u0C00-\u0C7F]/, 'Telugu'],
  [/[\u0C80-\u0CFF]/, 'Kannada'],
  [/[\u0D00-\u0D7F]/, 'Malayalam'],
  [/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/, 'Chinese, Japanese or Korean'],
  [/[\u0E00-\u0E7F]/, 'Thai'],
];

const list = (a: string[]) => (a.length <= 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

function hasUtf16(bytes: Uint8Array, word: string): boolean {
  const pat = new Uint8Array(word.length * 2);
  for (let i = 0; i < word.length; i++) pat[i * 2] = word.charCodeAt(i);
  outer: for (let i = 0; i <= bytes.length - pat.length; i++) {
    for (let j = 0; j < pat.length; j++) if (bytes[i + j] !== pat[j]) continue outer;
    return true;
  }
  return false;
}

export async function inspectWord(bytes: Uint8Array, name: string): Promise<Inspection> {
  const lower = name.toLowerCase();
  const ext: 'docx' | 'doc' = lower.endsWith('.doc') ? 'doc' : 'docx';
  if (!/\.(docx|doc)$/.test(lower)) return { problem: 'wrong-type', ext, notes: [] };
  if (bytes.length > MAX_BYTES) return { problem: 'too-large', ext, notes: [] };

  // A password-locked .docx is not a zip: Word wraps it in an "EncryptedPackage" container.
  const isOle = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  if (isOle && hasUtf16(bytes.subarray(0, Math.min(bytes.length, 4 * 1024 * 1024)), 'EncryptedPackage')) {
    return { problem: 'locked', ext: 'docx', notes: [] };
  }
  const pre = precheckWord(bytes, name);
  if (pre === 'old-word-format') {
    // An older .doc file saved with a .docx name. The converter reads it fine as a .doc.
    return { ext: 'doc', notes: ['This is an older Word file with a .docx name. Most of them convert well, but check the PDF before you share it.'] };
  }
  if (pre) return { problem: pre, ext, notes: [] };

  if (ext === 'doc') {
    return { ext, notes: ['This is an older .doc file. Most of them convert well, but check the PDF before you share it.'] };
  }

  const notes: string[] = [];
  const zip = listZip(bytes);
  if (!zip || !zip.has('word/document.xml')) return { problem: 'corrupt', ext, notes };

  try {
    const parts = [...zip.keys()].filter((k) => /^word\/(document|styles|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(k));
    const theme = [...zip.keys()].find((k) => /^word\/theme\/theme\d*\.xml$/.test(k));
    const xmls = await Promise.all([...parts, ...(theme ? [theme] : [])].map((k) => readZipText(bytes, zip.get(k)!)));

    const fonts = new Set<string>();
    for (const x of xmls) {
      for (const m of x.matchAll(/w:(?:ascii|hAnsi|cs)="([^"]+)"/g)) fonts.add(m[1]);
      for (const m of x.matchAll(/<a:(?:latin|cs) typeface="([^"]*)"/g)) if (m[1]) fonts.add(m[1]);
    }
    const swapped = [...fonts].filter((f) => !f.startsWith('+') && !isCovered(f)).sort();
    if (swapped.length) {
      notes.push(`This file uses ${list(swapped.slice(0, 4))}${swapped.length > 4 ? ' and other fonts' : ''}, which the converter does not have. A similar font is used instead, so line breaks may move a little.`);
    }

    const text = xmls.slice(0, parts.length).join(' ').replace(/<[^>]+>/g, ' ');
    const missing = MISSING_SCRIPTS.filter(([re]) => re.test(text)).map(([, n]) => n);
    if (missing.length) {
      notes.push(`This file has ${list(missing)} text. The converter has no font for it yet, so that text may show as empty boxes.`);
    }

    if ([...zip.keys()].some((k) => k.startsWith('word/embeddings/'))) {
      notes.push('This file has embedded objects, such as a chart or spreadsheet. They usually show as their last saved picture.');
    }
  } catch {
    // Looking inside is a courtesy. If it fails, the converter still gets the file.
  }
  return { ext, notes };
}
