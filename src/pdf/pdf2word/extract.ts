// Reads a PDF with pdf.js and takes out what a Word file needs: text with its position, font,
// size, weight and colour; pictures; ruled lines (for tables); links. Nothing leaves the device.
// Written so it also runs in Node for tests: the picture encoder is passed in.

import type { RawDoc, RawImage, RawItem, RawPage, RawSeg, RawFill, NoteKey } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type PdfJs = any;
type Matrix = number[];

export interface ImageObject { width: number; height: number; kind?: number; data?: Uint8ClampedArray | Uint8Array; bitmap?: ImageBitmap }
export type ImageEncoder = (img: ImageObject) => Promise<{ data: ArrayBuffer; type: 'png' | 'jpg' } | null>;

export interface ExtractResult {
  doc: RawDoc;
  notes: Set<NoteKey>;
  /** Pages that hold a picture but almost no text: scanned or photographed. */
  scannedPages: number[];
  textChars: number;
}

const BULLET_PUA = /[\uF0B7\uF0A7\uF076\uF0D8\uF0FC\uF0A8\uF0E0]/g;

const hex = (c: any): string | null => {
  if (typeof c === 'string') return c.replace('#', '').toLowerCase();
  if (c && c.length >= 3) return [c[0], c[1], c[2]].map((n: number) => Math.round(n).toString(16).padStart(2, '0')).join('');
  return null;
};

/**
 * Joined scripts (Hindi, Gujarati and others) are often stored as glyphs plus the real text in an
 * ActualText tag (our pdf.js copy is patched to pass it on). Where a tag holds text, it replaces
 * the glyphs inside it. Marked-content markers are dropped from the list.
 */
export function useActualText(items: any[]): any[] {
  const out: any[] = [];
  const stack: (string | null)[] = [];
  let collecting: { text: string; depth: number; parts: any[] } | null = null;
  for (const it of items) {
    if (it.type === 'beginMarkedContentProps' || it.type === 'beginMarkedContent') {
      const t = typeof it.actualText === 'string' ? it.actualText : null;
      stack.push(t);
      if (t !== null && !collecting) collecting = { text: t, depth: stack.length, parts: [] };
      continue;
    }
    if (it.type === 'endMarkedContent') {
      if (collecting && stack.length === collecting.depth) {
        const solid = collecting.parts.filter((p) => p.str.trim());
        if (solid.length) {
          const first = solid[0];
          // Keep a space that pdf.js placed in front of the first glyph: it separates words.
          if (/^\s/.test(first.str) && !/^\s/.test(collecting.text)) collecting.text = ' ' + collecting.text;
          const end = Math.max(...solid.map((p) => p.transform[4] + p.width));
          out.push({ ...first, str: collecting.text, width: Math.max(0, end - first.transform[4]) });
        }
        collecting = null;
      }
      stack.pop();
      continue;
    }
    if (collecting) collecting.parts.push(it); else out.push(it);
  }
  if (collecting) out.push(...collecting.parts);
  return out;
}

export async function extract(
  pdfjs: PdfJs,
  pdf: any,
  opts: { encodeImage?: ImageEncoder; onPage?: (n: number, total: number) => void; signal?: { aborted: boolean } } = {},
): Promise<ExtractResult> {
  const { OPS, Util } = pdfjs;
  const notes = new Set<NoteKey>();
  const pages: RawPage[] = [];
  const scannedPages: number[] = [];
  let textChars = 0, joinedChars = 0;
  const imageCache = new Map<string, Promise<{ data: ArrayBuffer; type: 'png' | 'jpg' } | null>>();

  for (let n = 1; n <= pdf.numPages; n++) {
    if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    opts.onPage?.(n, pdf.numPages);
    const page = await pdf.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    const vt: Matrix = vp.transform;
    const opList = await page.getOperatorList();
    const text = await page.getTextContent({ includeMarkedContent: true });
    text.items = useActualText(text.items);
    const annots = await page.getAnnotations().catch(() => []);
    const toPage = (x: number, y: number) => Util.applyTransform([x, y], vt) as [number, number];

    // --- Walk the drawing instructions: colours, pictures, ruled lines --------------------
    const colourStream: { ch: string; color: string }[] = [];
    const imagesPending: { objId?: string; inline?: any; box: [number, number, number, number] }[] = [];
    const segs: RawSeg[] = [];
    const fills: RawFill[] = [];
    let curves = 0;

    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    let fill = '000000';
    const stack: { ctm: Matrix; fill: string }[] = [];
    let path: { rects: number[][]; lines: number[][]; polys: number[][][] } = { rects: [], lines: [], polys: [] };

    const box = (m: Matrix) => {
      const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => toPage(...(Util.applyTransform([x, y], m) as [number, number])));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as [number, number, number, number];
    };
    const pt = (x: number, y: number) => toPage(...(Util.applyTransform([x, y], ctm) as [number, number]));

    const fnArray: number[] = opList.fnArray, argsArray: any[] = opList.argsArray;
    for (let i = 0; i < fnArray.length; i++) {
      const fn = fnArray[i], args = argsArray[i];
      switch (fn) {
        case OPS.save: stack.push({ ctm: ctm.slice(), fill }); break;
        case OPS.restore: { const s = stack.pop(); if (s) { ctm = s.ctm; fill = s.fill; } break; }
        case OPS.transform: ctm = Util.transform(ctm, args); break;
        case OPS.paintFormXObjectBegin:
          stack.push({ ctm: ctm.slice(), fill });
          if (args?.[0]) ctm = Util.transform(ctm, args[0]);
          break;
        case OPS.paintFormXObjectEnd: { const s = stack.pop(); if (s) { ctm = s.ctm; fill = s.fill; } break; }
        case OPS.setFillRGBColor: fill = hex(args) ?? fill; break;
        case OPS.showText: {
          for (const g of args[0] ?? []) {
            if (!g || typeof g === 'number' || !g.unicode) continue;
            for (const ch of g.unicode as string) if (ch.trim()) colourStream.push({ ch, color: fill });
          }
          break;
        }
        case OPS.paintImageXObject:
          imagesPending.push({ objId: args[0], box: box(ctm) });
          break;
        case OPS.paintInlineImageXObject:
          imagesPending.push({ inline: args[0], box: box(ctm) });
          break;
        case OPS.constructPath: {
          const [ops, coords] = args as [number[], number[]];
          let j = 0, cx = 0, cy = 0;
          for (const op of ops) {
            if (op === OPS.rectangle) {
              const [x, y, w, h] = coords.slice(j, j + 4); j += 4;
              const a = pt(x, y), b = pt(x + w, y + h);
              path.rects.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
            } else if (op === OPS.moveTo) { cx = coords[j++]; cy = coords[j++]; path.polys.push([pt(cx, cy)]); }
            else if (op === OPS.lineTo) {
              const x = coords[j++], y = coords[j++];
              path.lines.push([...pt(cx, cy), ...pt(x, y)]); cx = x; cy = y;
              path.polys[path.polys.length - 1]?.push(pt(x, y));
            } else if (op === OPS.curveTo) { j += 6; curves++; }
            else if (op === OPS.curveTo2 || op === OPS.curveTo3) { j += 4; curves++; }
          }
          break;
        }
        case OPS.stroke: case OPS.closeStroke: case OPS.fillStroke: case OPS.eoFillStroke:
        case OPS.closeFillStroke: case OPS.closeEOFillStroke: {
          for (const [x1, y1, x2, y2] of path.rects) {
            segs.push({ x1, y1, x2, y2: y1 }, { x1, y1: y2, x2, y2 }, { x1, y1, x2: x1, y2 }, { x1: x2, y1, x2, y2 });
          }
          for (const [x1, y1, x2, y2] of path.lines) {
            if (Math.abs(y1 - y2) < 0.8 && Math.abs(x1 - x2) > 2) segs.push({ x1: Math.min(x1, x2), x2: Math.max(x1, x2), y1: (y1 + y2) / 2, y2: (y1 + y2) / 2 });
            else if (Math.abs(x1 - x2) < 0.8 && Math.abs(y1 - y2) > 2) segs.push({ y1: Math.min(y1, y2), y2: Math.max(y1, y2), x1: (x1 + x2) / 2, x2: (x1 + x2) / 2 });
          }
          path = { rects: [], lines: [], polys: [] };
          break;
        }
        case OPS.fill: case OPS.eoFill: {
          // A filled shape drawn as four straight sides is a box too (cell shading, thick rules).
          for (const poly of path.polys) {
            if (poly.length < 4 || poly.length > 6) continue;
            const square = poly.every((q, k) => { const r = poly[(k + 1) % poly.length]; return Math.abs(q[0] - r[0]) < 0.5 || Math.abs(q[1] - r[1]) < 0.5; });
            if (!square) continue;
            const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
            path.rects.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
          }
          for (const [x1, y1, x2, y2] of path.rects) {
            const w = x2 - x1, h = y2 - y1;
            if (h <= 2.5 && w > 2) segs.push({ x1, x2, y1: (y1 + y2) / 2, y2: (y1 + y2) / 2 });
            else if (w <= 2.5 && h > 2) segs.push({ y1, y2, x1: (x1 + x2) / 2, x2: (x1 + x2) / 2 });
            else if (w > 2 && h > 2) fills.push({ x: x1, y: y1, w, h, color: fill });
          }
          path = { rects: [], lines: [], polys: [] };
          break;
        }
        case OPS.endPath: path = { rects: [], lines: [], polys: [] }; break;
      }
    }
    if (curves > 300) notes.add('vector');

    // --- Text ------------------------------------------------------------------------------
    const fontInfo = new Map<string, { name: string; bold: boolean; italic: boolean }>();
    const font = (id: string) => {
      let f = fontInfo.get(id);
      if (!f) {
        let o: any = null;
        try { o = page.commonObjs.has(id) ? page.commonObjs.get(id) : null; } catch { o = null; }
        const raw: string = (o?.name ?? text.styles?.[id]?.fontFamily ?? '').replace(/^[A-Z]{6}\+/, '');
        f = {
          name: raw,
          bold: !!o?.bold || !!o?.black || /bold|black|heavy|semibold|demi/i.test(raw),
          italic: !!o?.italic || /italic|oblique/i.test(raw),
        };
        fontInfo.set(id, f);
      }
      return f;
    };

    const links = (annots as any[])
      .filter((a) => a.subtype === 'Link' && (a.url || a.unsafeUrl) && a.rect)
      .map((a) => {
        const p1 = toPage(a.rect[0], a.rect[1]), p2 = toPage(a.rect[2], a.rect[3]);
        return { url: (a.url || a.unsafeUrl) as string, x1: Math.min(p1[0], p2[0]), y1: Math.min(p1[1], p2[1]), x2: Math.max(p1[0], p2[0]), y2: Math.max(p1[1], p2[1]) };
      })
      .filter((l) => /^(https?:|mailto:|tel:)/i.test(l.url));
    if ((annots as any[]).some((a) => a.subtype === 'Widget')) notes.add('forms');

    const items: RawItem[] = [];
    const sideways: string[] = [];
    let pos = 0, lastColour = '000000', pageChars = 0, odd = 0;
    for (const it of text.items as any[]) {
      if (typeof it.str !== 'string') continue;
      // Word files cannot hold control characters.
      it.str = it.str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
      if (!it.str) continue;
      const tx: Matrix = Util.transform(vt, it.transform);
      const size = Math.hypot(tx[2], tx[3]);
      if (!size) continue;
      const f = font(it.fontName);
      // Colour each character by matching it with the drawing instructions, in order.
      const colours: string[] = [];
      for (const ch of it.str as string) {
        if (!ch.trim()) { colours.push(lastColour); continue; }
        pageChars++;
        if (/[\u0900-\u0DFF]/.test(ch)) joinedChars++;
        if (/[\uE000-\uF8FF\uFFFD]/.test(ch) && !BULLET_PUA.test(ch)) odd++;
        BULLET_PUA.lastIndex = 0;
        // Joined-script text often comes from ActualText, which has no matching glyphs.
        if (/[\u0900-\u0DFF]/.test(ch)) {
          // Roughly one glyph per character: take the colour there and move on.
          if (pos < colourStream.length) lastColour = colourStream[pos++].color;
          colours.push(lastColour); continue;
        }
        let k = pos;
        while (k < colourStream.length && k < pos + 300 && colourStream[k].ch !== ch) k++;
        if (k < colourStream.length && colourStream[k].ch === ch) { lastColour = colourStream[k].color; pos = k + 1; }
        colours.push(lastColour);
      }
      if (Math.abs(tx[1]) > size * 0.05 || Math.abs(tx[2]) > size * 0.05 || tx[0] < 0) {
        if (it.str.trim()) sideways.push(it.str);
        continue;
      }
      const st = text.styles?.[it.fontName];
      const asc = st && st.ascent > 0.5 && st.ascent < 1.3 ? st.ascent : 0.9;
      const lh = st && st.ascent - st.descent > 0.9 && st.ascent - st.descent < 1.7 ? st.ascent - st.descent : 1.17;
      const base = { y: tx[5], size: Math.abs(tx[3]) || size, font: f.name, bold: f.bold, italic: f.italic, asc, lh };
      // Split the item where its colour changes.
      const chars = [...(it.str as string)];
      const w = it.width as number;
      let start = 0;
      for (let c = 1; c <= chars.length; c++) {
        if (c === chars.length || colours[c] !== colours[start]) {
          const s = chars.slice(start, c).join('');
          items.push({ ...base, i: items.length, s, x: tx[4] + (w * start) / chars.length, w: (w * (c - start)) / chars.length, color: colours[start] });
          start = c;
        }
      }
    }
    for (const item of items) {
      const cx = item.x + item.w / 2, cy = item.y - item.size * 0.3;
      const l = links.find((l) => cx >= l.x1 - 1 && cx <= l.x2 + 1 && cy >= l.y1 - 2 && cy <= l.y2 + 2);
      if (l) item.link = l.url;
    }
    if (sideways.length) {
      notes.add('rotated');
      const maxY = Math.max(vp.height * 0.5, ...items.map((i) => i.y));
      items.push({ s: sideways.join(' '), x: 72, y: Math.min(vp.height - 10, maxY + 30), w: 1, size: 10, font: '', bold: false, italic: false, color: '000000' });
    }
    if (odd > 5 && odd > pageChars * 0.1) notes.add('unreadable');
    textChars += pageChars;

    // --- Pictures ----------------------------------------------------------------------------
    const images: RawImage[] = [];
    let imageArea = 0;
    for (const p of imagesPending) {
      const [x1, y1, x2, y2] = p.box;
      const w = x2 - x1, h = y2 - y1;
      if (w < 4 || h < 4) continue;
      imageArea += Math.min(w * h, vp.width * vp.height);
      if (!opts.encodeImage) continue;
      let enc: Promise<{ data: ArrayBuffer; type: 'png' | 'jpg' } | null>;
      if (p.objId) {
        const id = p.objId;
        enc = imageCache.get(id) ?? (async () => {
          const store = id.startsWith('g_') ? page.commonObjs : page.objs;
          const obj = await new Promise<any>((resolve) => { try { store.get(id, resolve); } catch { resolve(null); } });
          return obj ? opts.encodeImage!(obj) : null;
        })();
        imageCache.set(id, enc);
      } else enc = opts.encodeImage(p.inline);
      const out = await enc.catch(() => null);
      if (out) images.push({ x: x1, y: y1, w, h, data: out.data, type: out.type });
    }
    if (pageChars < 10 && imageArea > vp.width * vp.height * 0.4) scannedPages.push(n);

    pages.push({ w: vp.width, h: vp.height, items, images, segs, fills });
    page.cleanup();
  }
  if (scannedPages.length && scannedPages.length < pdf.numPages) notes.add('scanned-pages');
  if (joinedChars > 20) notes.add('joined-script');
  let title: string | undefined;
  try { title = ((await pdf.getMetadata())?.info as any)?.Title || undefined; } catch { /* no title */ }
  return { doc: { pages, title }, notes, scannedPages, textChars };
}
