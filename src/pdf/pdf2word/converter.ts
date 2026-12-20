// PDF to Word, on this device. pdf.js reads the PDF (its own worker parses the file), the
// pieces are rebuilt into paragraphs and written as .docx in a second worker, so the page
// never freezes. Both are loaded only after a file is chosen.

import { url } from '../../lib/url';
import type { NoteKey, RawDoc } from './types';
import type { ImageObject } from './extract';

const PDFJS_VERSION = '4.10.38';
/** Largest file we accept. Set from testing: see docs/phase-3/REPORT.md. */
export const MAX_BYTES = 100 * 1024 * 1024;

export type PdfProblem =
  | 'wrong-type' | 'not-pdf' | 'empty' | 'too-large' | 'corrupt' | 'locked' | 'wrong-password' | 'scanned' | 'no-text'
  | 'failed' | 'cancelled' | 'out-of-memory' | 'offline' | 'unsupported-browser';

export class PdfError extends Error {
  constructor(public problem: PdfProblem) { super(problem); }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
let pdfjsPromise: Promise<any> | null = null;
async function pdfjs() {
  pdfjsPromise ??= import('pdfjs-dist').then((m) => {
    m.GlobalWorkerOptions.workerSrc = url(`engines/pdfjs/${PDFJS_VERSION}/pdf.worker.min.mjs`);
    return m;
  }).catch((e) => { pdfjsPromise = null; throw navigator.onLine === false ? new PdfError('offline') : e; });
  return pdfjsPromise;
}

/** True when this browser can run the converter. */
export function supported(): boolean {
  return typeof Worker === 'function' && typeof Blob === 'function' && 'arrayBuffer' in Blob.prototype && typeof ReadableStream === 'function';
}

// pdf.js needs Promise.withResolvers, which Safari added only in 17.4. This adds it on older browsers.
const P = Promise as unknown as { withResolvers?: unknown };
P.withResolvers ??= function withResolvers<T>() {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};

async function open(bytes: Uint8Array, password?: string) {
  const lib = await pdfjs();
  try {
    return await lib.getDocument({ data: bytes.slice(), password, isEvalSupported: false, fontExtraProperties: true }).promise;
  } catch (e: any) {
    if (e?.name === 'PasswordException') throw new PdfError(e.code === 2 ? 'wrong-password' : 'locked');
    if (e?.name === 'InvalidPDFException' || e?.name === 'MissingPDFException' || e?.name === 'FormatError') throw new PdfError('corrupt');
    if (e instanceof PdfError) throw e;
    throw new PdfError('corrupt');
  }
}

export interface PdfInspection { problem?: PdfProblem; pages?: number; thumb?: Blob | null }

/** Quick checks when a file is added: type, size, password, page count and a first-page picture. */
export async function inspectPdf(file: File): Promise<PdfInspection> {
  if (file.size === 0) return { problem: 'empty' };
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const headText = String.fromCharCode(...head);
  if (!headText.includes('%PDF-')) {
    return { problem: /\.pdf$/i.test(file.name) ? 'not-pdf' : 'wrong-type' };
  }
  if (file.size > MAX_BYTES) return { problem: 'too-large' };
  try {
    const pdf = await open(new Uint8Array(await file.arrayBuffer()));
    try {
      return { pages: pdf.numPages, thumb: await thumbnail(pdf) };
    } finally { void pdf.destroy(); }
  } catch (e) {
    return { problem: e instanceof PdfError ? e.problem : 'corrupt' };
  }
}

async function thumbnail(pdf: any, width = 96): Promise<Blob | null> {
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: (width * 2) / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
    return await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  } catch { return null; }
}

// --- Pictures: turned into PNG (with transparency or few pixels) or JPEG (photos) -------------
const MAX_SIDE = 2400;
async function encodeImage(img: ImageObject): Promise<{ data: ArrayBuffer; type: 'png' | 'jpg' } | null> {
  const w = img.width, h = img.height;
  if (!w || !h) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  const ctx = src.getContext('2d')!;
  let alpha = false;
  if (img.bitmap) {
    ctx.drawImage(img.bitmap, 0, 0);
    const sample = ctx.getImageData(0, 0, Math.min(w, 64), Math.min(h, 64)).data;
    for (let i = 3; i < sample.length; i += 4) if (sample[i] < 255) { alpha = true; break; }
  } else if (img.data) {
    const id = ctx.createImageData(w, h);
    const out = id.data, d = img.data;
    if (img.kind === 1) {
      const rowBytes = (w + 7) >> 3;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const bit = (d[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
        const o = (y * w + x) * 4; const v = bit ? 255 : 0;
        out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
      }
    } else if (img.kind === 2) {
      for (let i = 0, j = 0; j < out.length; i += 3, j += 4) { out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2]; out[j + 3] = 255; }
    } else {
      out.set(d.subarray(0, out.length));
      for (let i = 3; i < out.length; i += 4) if (out[i] < 255) { alpha = true; break; }
    }
    ctx.putImageData(id, 0, 0);
  } else return null;
  let canvas = src;
  if (scale < 1) {
    canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    canvas.getContext('2d')!.drawImage(src, 0, 0, canvas.width, canvas.height);
  }
  const type: 'png' | 'jpg' = alpha || w * h < 40000 ? 'png' : 'jpg';
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type === 'png' ? 'image/png' : 'image/jpeg', 0.9));
  src.width = src.height = canvas.width = canvas.height = 0;
  return blob ? { data: await blob.arrayBuffer(), type } : null;
}

export const NOTE_TEXT: Record<NoteKey, string> = {
  'columns': 'This PDF is set in columns. In Word they come one after the other, in reading order.',
  'scanned-pages': 'Some pages have no text, only a picture of the page (they look scanned). Those pages come through as pictures.',
  'unreadable': 'Some text uses a font that hides its letters, so parts of it may come through as odd symbols.',
  'forms': 'Fillable form fields are not kept. Their printed text is.',
  'rotated': 'Sideways text was moved to the end of its page.',
  'vector': 'Charts and drawings made of lines and shapes are not kept. Pictures are.',
  'background': 'A full-page background picture was left out, so the text stays editable.',
  'joined-script': 'Hindi or Gujarati text came through, but a few words may have a stray space. Check them before you send the file.',
};

export interface ConvertResult { docx: Blob; notes: string[]; pages: number }

export class PdfToWord {
  private worker: Worker | null = null;
  private aborted = { aborted: false };

  async convert(bytes: Uint8Array, password: string | undefined, onProgress: (stage: 'read' | 'write', p: number) => void): Promise<ConvertResult> {
    this.aborted = { aborted: false };
    const signal = this.aborted;
    const lib = await pdfjs();
    const [{ extract }, pdf] = await Promise.all([import('./extract'), open(bytes, password)]);
    let raw: Awaited<ReturnType<typeof extract>>;
    try {
      raw = await extract(lib, pdf, { encodeImage, signal, onPage: (n, total) => onProgress('read', ((n - 1) / total) * 100) });
    } catch (e) {
      if (signal.aborted) throw new PdfError('cancelled');
      throw e instanceof PdfError ? e : new PdfError(isMemory(e) ? 'out-of-memory' : 'failed');
    } finally { void pdf.destroy(); }
    if (signal.aborted) throw new PdfError('cancelled');
    if (raw.textChars < 5) throw new PdfError(raw.scannedPages.length ? 'scanned' : 'no-text');
    onProgress('write', 0);
    const { data, notes: keys } = await this.write(raw.doc, [...raw.notes]);
    const notes = keys.map((k) => NOTE_TEXT[k]);
    return { docx: new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), notes, pages: raw.doc.pages.length };
  }

  private write(doc: RawDoc, notes: NoteKey[]): Promise<{ data: ArrayBuffer; notes: NoteKey[] }> {
    this.worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const w = this.worker;
    return new Promise((resolve, reject) => {
      const done = () => { w.onmessage = null; w.onerror = null; };
      w.onmessage = (e) => { done(); e.data.ok ? resolve({ data: e.data.data, notes: e.data.notes }) : reject(new PdfError(e.data.memory ? 'out-of-memory' : 'failed')); };
      w.onerror = () => { done(); this.worker = null; w.terminate(); reject(new PdfError('failed')); };
      const transfer = doc.pages.flatMap((p) => p.images.map((i) => i.data));
      w.postMessage({ doc, notes }, transfer);
      this.reject = (e) => { done(); reject(e); };
    });
  }
  private reject: ((e: Error) => void) | null = null;

  cancel() {
    this.aborted.aborted = true;
    if (this.worker) { this.worker.terminate(); this.worker = null; this.reject?.(new PdfError('cancelled')); }
  }
}

function isMemory(e: unknown) {
  return e instanceof RangeError || /memory|allocation/i.test(String((e as Error)?.message ?? e));
}
