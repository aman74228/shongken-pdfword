// Shared helpers for the page tools: open and draw PDFs with pdf.js, run pdf-lib jobs in a
// worker, name and save files. Loaded only after a file is chosen.
import { url } from '../../lib/url';
import type { OpRequest, OpResult } from './ops-worker';

const PDFJS_VERSION = '4.10.38';
export const MAX_PDF_BYTES = 200 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;

export type PageProblem = 'wrong-type' | 'not-pdf' | 'empty' | 'corrupt' | 'locked' | 'too-large' | 'out-of-memory' | 'failed' | 'offline' | 'not-image' | 'image-unreadable';

export const PROBLEM_TEXT: Record<PageProblem, { title: string; next: string }> = {
  'wrong-type': { title: 'This is not a PDF.', next: 'Choose a file that ends in .pdf.' },
  'not-pdf': { title: 'This file has a PDF name, but it is not a PDF inside.', next: 'Open it to see what it is. If it is a document, save or print it as a PDF and try again.' },
  'empty': { title: 'This file is empty.', next: 'It has 0 bytes. Check that it saved properly, then choose it again.' },
  'corrupt': { title: 'This PDF is damaged, so it cannot be read.', next: 'Try opening it in a PDF reader. If it opens, print it to a new PDF and use that.' },
  'locked': { title: 'This PDF is protected with a password, so its pages cannot be changed here.', next: 'Open it with the password in a PDF reader, save a copy without the password, and try again.' },
  'too-large': { title: 'This file is too large.', next: `Use files up to ${MAX_PDF_BYTES / 1048576} MB.` },
  'out-of-memory': { title: 'This device ran out of memory.', next: 'Close other tabs and apps and try again, or use fewer or smaller files.' },
  'failed': { title: 'Something went wrong with this file.', next: 'Try again. If it keeps happening, the file may use something we cannot read.' },
  'offline': { title: 'You are offline, so the tool cannot load.', next: 'Connect to the internet and try again.' },
  'not-image': { title: 'This is not a picture.', next: 'Choose JPG or PNG pictures. Most phones save photos as JPG.' },
  'image-unreadable': { title: 'This browser cannot open this kind of picture.', next: 'Save it as JPG or PNG and try again. On iPhone, HEIC photos open in Safari.' },
};

export class PageError extends Error { constructor(public problem: PageProblem) { super(problem); } }

const P = Promise as unknown as { withResolvers?: unknown };
P.withResolvers ??= function withResolvers<T>() {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};

/* eslint-disable @typescript-eslint/no-explicit-any */
let lib: Promise<any> | null = null;
export function pdfjs(): Promise<any> {
  lib ??= import('pdfjs-dist').then((m) => {
    m.GlobalWorkerOptions.workerSrc = url(`engines/pdfjs/${PDFJS_VERSION}/pdf.worker.min.mjs`);
    return m;
  }).catch((e) => { lib = null; throw navigator.onLine === false ? new PageError('offline') : e; });
  return lib;
}

/** Checks a PDF and opens it with pdf.js for drawing pages. Locked files are refused (we never break a password). */
export async function openPdf(file: File, maxBytes = MAX_PDF_BYTES): Promise<any> {
  if (file.size === 0) throw new PageError('empty');
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (!String.fromCharCode(...head).includes('%PDF-')) throw new PageError(/\.pdf$/i.test(file.name) ? 'not-pdf' : 'wrong-type');
  if (file.size > maxBytes) throw new PageError('too-large');
  const m = await pdfjs();
  try {
    const doc = await m.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    // pdf-lib cannot rewrite encrypted PDFs, even ones that open without a password.
    const enc = await doc.getMetadata().then((md: any) => !!md?.info?.IsEncrypted || !!md?.info?.EncryptFilterName).catch(() => false);
    if (enc) { void doc.destroy(); throw new PageError('locked'); }
    return doc;
  } catch (e: any) {
    if (e instanceof PageError) throw e;
    if (e?.name === 'PasswordException') throw new PageError('locked');
    throw new PageError('corrupt');
  }
}

/** Draws one page to a canvas, at a width in CSS pixels (doubled for sharp screens) or a scale. */
export async function drawPage(doc: any, n: number, opts: { width?: number; scale?: number; rotate?: number }): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1, rotation: (page.rotate + (opts.rotate ?? 0)) % 360 });
  const scale = opts.scale ?? ((opts.width ?? 120) * 2) / base.width;
  const vp = page.getViewport({ scale, rotation: (page.rotate + (opts.rotate ?? 0)) % 360 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();
  return canvas;
}

let worker: Worker | null = null;
export function runOp(req: OpRequest, transfer: Transferable[] = []): Promise<ArrayBuffer[]> {
  worker ??= new Worker(new URL('./ops-worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  return new Promise((resolve, reject) => {
    w.onmessage = (e: MessageEvent<OpResult>) => { e.data.ok ? resolve(e.data.files) : reject(new PageError(e.data.problem)); };
    w.onerror = () => { worker = null; w.terminate(); reject(new PageError('failed')); };
    w.postMessage(req, transfer);
  });
}
export function stopOps() { worker?.terminate(); worker = null; }

export function saveBlob(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}

export const baseName = (n: string) => n.replace(/\.[^.]+$/, '');
export const fmtSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);

/** Reads "1-3, 5, 8-" into page numbers (1-based), within 1..total. Returns null if it cannot be read. */
export function parseRanges(text: string, total: number): number[][] | null {
  const groups: number[][] = [];
  for (const part of text.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\d+)?\s*(?:[-–to]+\s*(\d+)?)?$/i.exec(part);
    if (!m || (!m[1] && !m[2])) return null;
    const isRange = /[-–]|to/i.test(part);
    const a = m[1] ? +m[1] : 1, b = isRange ? (m[2] ? +m[2] : total) : a;
    if (a < 1 || b < 1 || a > total || b > total) return null;
    const g: number[] = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) g.push(i);
    groups.push(a <= b ? g : g.reverse());
  }
  return groups.length ? groups : null;
}
