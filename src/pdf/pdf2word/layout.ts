// Turns the loose pieces read from a PDF back into a document: lines, paragraphs, headings,
// lists, tables, pictures, headers and footers. Pure code with no browser parts, so it is
// tested in Node as well.

import type { RawDoc, RawImage, RawItem, RawPage, RawSeg, NoteKey } from './types';

export interface Run {
  text: string;
  bold: boolean; italic: boolean; color: string; size: number; font: string;
  link?: string; sup?: boolean; tab?: boolean; field?: 'page' | 'pages';
  /** For a tab: where the text after it starts on the page. */
  tabTo?: number;
}
export type ListInfo = { kind: 'bullet' | NumKind; level: number; instance: number };
export type NumKind = 'decimal' | 'lowerLetter' | 'upperLetter' | 'lowerRoman' | 'upperRoman';
export interface Para {
  kind: 'p';
  runs: Run[];
  heading?: 1 | 2 | 3;
  align: 'left' | 'center' | 'right' | 'justify';
  indent: number; firstLine: number; spaceBefore: number; lineRatio?: number;
  list?: ListInfo;
  pageBreak?: boolean;
  /** Tab stops, in points from the left edge of the text. */
  tabs?: { pos: number; right?: boolean }[];
}
export interface Cell { paras: Para[]; span: number; shade?: string }
export interface Table { kind: 'table'; cols: number[]; rows: Cell[][]; pageBreak?: boolean; spaceBefore: number }
export interface Img { kind: 'img'; data: ArrayBuffer; type: 'png' | 'jpg'; w: number; h: number; align: 'left' | 'center' | 'right'; spaceBefore: number; pageBreak?: boolean }
export type Block = Para | Table | Img;
export interface Section {
  w: number; h: number;
  margins: { top: number; right: number; bottom: number; left: number; header: number; footer: number };
  header?: Para[]; footer?: Para[];
  blocks: Block[];
}
export interface DocModel { sections: Section[]; bodySize: number; bodyFont: string; lineRatio: number; title?: string; notes: Set<NoteKey> }

interface Line { items: RawItem[]; x0: number; x1: number; y: number; size: number; lh: number; top: number; bottom: number; text: string }

const JOINED_GAP = 0.1;
const INDIC = /[\u0900-\u0DFF]/;
const isWs = (s: string) => !s.trim();
const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------------------------------------
// Lines

function makeLines(items: RawItem[]): Line[] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const groups: RawItem[][] = [];
  const gy: number[] = [], gs: number[] = [];
  for (const it of sorted) {
    let target = -1;
    for (let k = groups.length - 1; k >= Math.max(0, groups.length - 4); k--) {
      const tol = 0.45 * Math.min(gs[k], it.size);
      const sup = !isWs(it.s) && it.size < 0.85 * gs[k] && it.y < gy[k] && gy[k] - it.y < 0.6 * gs[k];
      if (Math.abs(gy[k] - it.y) < tol || sup) { target = k; break; }
    }
    if (target < 0) { groups.push([it]); gy.push(it.y); gs.push(it.size); }
    else {
      groups[target].push(it);
      if (!isWs(it.s) && it.size > gs[target]) { gs[target] = it.size; gy[target] = it.y; }
    }
  }
  const lines: Line[] = [];
  for (const g of groups) {
    // Keep the PDF's own order when it runs left to right (joined scripts draw some marks
    // slightly to the left); otherwise sort by position.
    g.sort((a, b) => (a.i ?? 0) - (b.i ?? 0));
    const solidG = g.filter((it) => !isWs(it.s));
    const ordered = solidG.every((it, k) => k === 0 || it.x >= solidG[k - 1].x - it.size * 0.6);
    if (!ordered) g.sort((a, b) => a.x - b.x);
    const solid = g.filter((i) => !isWs(i.s));
    if (!solid.length) continue;
    // The main size is the one most characters use.
    const bySize = new Map<number, number>();
    for (const i of solid) bySize.set(Math.round(i.size * 2) / 2, (bySize.get(Math.round(i.size * 2) / 2) ?? 0) + i.s.length);
    const size = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const y = median(solid.filter((i) => Math.abs(i.size - size) < 0.6).map((i) => i.y)) || solid[0].y;
    const x0 = Math.min(...solid.map((i) => i.x)), x1 = Math.max(...solid.map((i) => i.x + i.w));
    const maxSize = Math.max(...solid.map((i) => i.size));
    const main = solid.find((i) => Math.abs(i.size - size) < 0.6) ?? solid[0];
    const lh = main.lh ?? 1.17, asc = main.asc ?? 0.9;
    lines.push({ items: g, x0, x1, y, size, lh, top: y - maxSize * asc, bottom: y + size * (lh - asc), text: g.map((i) => i.s).join('') });
  }
  return lines.sort((a, b) => a.y - b.y);
}

function lineRuns(line: Line): Run[] {
  const runs: Run[] = [];
  let prev: RawItem | null = null;
  const push = (r: Run) => {
    const last = runs[runs.length - 1];
    if (last && !last.tab && !r.tab && !last.field && last.bold === r.bold && last.italic === r.italic && last.color === r.color
      && last.size === r.size && last.font === r.font && last.link === r.link && last.sup === r.sup) last.text += r.text;
    else runs.push(r);
  };
  const style = (i: RawItem) => ({
    bold: i.bold, italic: i.italic, color: i.color, size: Math.round(i.size * 2) / 2, font: i.font, link: i.link,
    sup: i.size < line.size * 0.85 && line.y - i.y > line.size * 0.2 ? true : undefined,
  });
  // Joined scripts (Hindi, Gujarati...) are drawn in small pieces, and pdf.js guesses spaces
  // between them that are often wrong. There, spaces come from the gaps between pieces only.
  const items: RawItem[] = [];
  const solidIdx = line.items.map((it, k) => (isWs(it.s) ? -1 : k)).filter((k) => k >= 0);
  line.items.forEach((it, k) => {
    const before = [...solidIdx].reverse().find((j) => j < k), after = solidIdx.find((j) => j > k);
    const a = before !== undefined ? line.items[before].s.trimEnd() : '', b = after !== undefined ? line.items[after].s.trimStart() : '';
    const joined = INDIC.test(a.slice(-1)) && INDIC.test(b[0] ?? '');
    if (isWs(it.s)) { if (!joined) items.push(it); return; }
    const prevJoined = before !== undefined && INDIC.test(a.slice(-1)) && INDIC.test(it.s.trimStart()[0] ?? '');
    const nextJoined = after !== undefined && INDIC.test(it.s.trimEnd().slice(-1)) && INDIC.test(b[0] ?? '');
    let s = it.s;
    if (prevJoined) s = s.trimStart();
    if (nextJoined) s = s.trimEnd();
    items.push(s === it.s ? it : { ...it, s });
  });
  for (const it of items) {
    if (isWs(it.s)) {
      // A blank item stands for the space it covers. One with no width is not a real space.
      if (it.w < line.size * 0.1) continue;
      // It is a tab only if the text on each side is really that far apart.
      const nextSolid = items.slice(items.indexOf(it) + 1).find((n) => !isWs(n.s));
      const wide = it.w > line.size * 2.5 && !!prev && !!nextSolid && nextSolid.x - (prev.x + prev.w) > line.size * 2.5;
      if (prev && !isWs(prev.s)) push({ ...style(prev), text: '', tab: wide ? true : undefined, tabTo: wide ? it.x + it.w : undefined });
      if (!runs[runs.length - 1]?.tab && prev && !isWs(prev.s)) runs[runs.length - 1].text += ' ';
      prev = it;
      continue;
    }
    if (prev) {
      const gap = it.x - (prev.x + prev.w);
      const lastRun = runs[runs.length - 1];
      const endsWithSpace = !lastRun || lastRun.tab || /\s$/.test(lastRun.text);
      const joinedHere = INDIC.test(lastRun?.text.slice(-1) ?? '') && INDIC.test(it.s[0]);
      if (gap > line.size * 2.5 && !isWs(prev.s) && !joinedHere) push({ ...style(it), text: '', tab: true, tabTo: it.x });
      // Joined scripts are drawn in pieces with small gaps inside words, so need a wider gap.
      const joined = INDIC.test(lastRun?.text.slice(-1) ?? '') && INDIC.test(it.s[0]);
      if (!(gap > line.size * 2.5 && !isWs(prev.s) && !joinedHere) && gap > line.size * (joined ? JOINED_GAP : 0.15) && !(joined && prev.w < line.size * 0.1) && !endsWithSpace && !/^\s/.test(it.s)) lastRun.text += ' ';
    }
    push({ ...style(it), text: it.s });
    prev = it;
  }
  return runs.filter((r) => r.tab || r.text);
}

const runsText = (runs: Run[]) => runs.map((r) => (r.tab ? '\t' : r.text)).join('');

// ---------------------------------------------------------------------------------------------
// Tables from ruled lines

interface Grid { xs: number[]; ys: number[]; spans: number[][]; x0: number; x1: number; y0: number; y1: number }

function mergeSegs(segs: { a: number; b1: number; b2: number }[]) {
  segs.sort((p, q) => p.a - q.a || p.b1 - q.b1);
  const out: { a: number; b1: number; b2: number }[] = [];
  for (const s of segs) {
    const m = out.find((o) => Math.abs(o.a - s.a) < 1.5 && s.b1 <= o.b2 + 3 && s.b2 >= o.b1 - 3);
    if (m) { m.b1 = Math.min(m.b1, s.b1); m.b2 = Math.max(m.b2, s.b2); m.a = (m.a + s.a) / 2; }
    else out.push({ ...s });
  }
  return out.filter((s) => s.b2 - s.b1 > 4);
}

function cluster(vals: number[], tol: number): number[] {
  const s = [...vals].sort((a, b) => a - b);
  const out: number[][] = [];
  for (const v of s) {
    const last = out[out.length - 1];
    if (last && v - last[last.length - 1] <= tol) last.push(v); else out.push([v]);
  }
  return out.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

function findGrids(segs: RawSeg[]): Grid[] {
  const H = mergeSegs(segs.filter((s) => s.y1 === s.y2).map((s) => ({ a: s.y1, b1: Math.min(s.x1, s.x2), b2: Math.max(s.x1, s.x2) })));
  const V = mergeSegs(segs.filter((s) => s.x1 === s.x2 && s.y1 !== s.y2).map((s) => ({ a: s.x1, b1: Math.min(s.y1, s.y2), b2: Math.max(s.y1, s.y2) })));
  const n = H.length + V.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let h = 0; h < H.length; h++) for (let v = 0; v < V.length; v++) {
    const hs = H[h], vs = V[v];
    if (vs.a >= hs.b1 - 3 && vs.a <= hs.b2 + 3 && hs.a >= vs.b1 - 3 && hs.a <= vs.b2 + 3) parent[find(h)] = find(H.length + v);
  }
  const comps = new Map<number, { h: typeof H; v: typeof V }>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!comps.has(r)) comps.set(r, { h: [], v: [] });
    if (i < H.length) comps.get(r)!.h.push(H[i]); else comps.get(r)!.v.push(V[i - H.length]);
  }
  const grids: Grid[] = [];
  for (const { h, v } of comps.values()) {
    if (h.length < 2 || v.length < 2) continue;
    const xs = cluster(v.map((s) => s.a), 2.5), ys = cluster(h.map((s) => s.a), 2.5);
    if (xs.length < 2 || ys.length < 2 || (xs.length - 1) * (ys.length - 1) < 2) continue;
    if (xs[xs.length - 1] - xs[0] < 30 || ys[ys.length - 1] - ys[0] < 8) continue;
    const hasV = (x: number, ya: number, yb: number) => { const m = (ya + yb) / 2; return v.some((s) => Math.abs(s.a - x) < 2.5 && s.b1 <= m && s.b2 >= m); };
    const spans: number[][] = [];
    for (let r = 0; r < ys.length - 1; r++) {
      const row: number[] = [];
      for (let c = 0; c < xs.length - 1;) {
        let c2 = c;
        while (c2 + 1 < xs.length - 1 && !hasV(xs[c2 + 1], ys[r], ys[r + 1])) c2++;
        row.push(c2 - c + 1);
        c = c2 + 1;
      }
      spans.push(row);
    }
    grids.push({ xs, ys, spans, x0: xs[0], x1: xs[xs.length - 1], y0: ys[0], y1: ys[ys.length - 1] });
  }
  return grids;
}

// ---------------------------------------------------------------------------------------------
// Paragraphs

const BULLET = /^\s*(?:[•●○◦▪■□►▸‣⁃\uF0B7\uF0A7\uF076\uF0D8\uF0FC\uF0A8\u2043\u2219\u25E6\u2023]\s*|[–\-*·](\s+|$))/;
const NUMBERED = /^\s*\(?(\d{1,3}|[a-zA-Z]|[ivxIVX]{1,4})([.)])(\s+|$)/;

function romanValue(s: string): number {
  const m: Record<string, number> = { i: 1, v: 5, x: 10 };
  let t = 0; const l = s.toLowerCase();
  for (let i = 0; i < l.length; i++) { const a = m[l[i]], b = m[l[i + 1]] ?? 0; t += a < b ? -a : a; }
  return t;
}

interface Region { L: number; R: number }

function listMarker(text: string): { kind: 'bullet' } | { kind: NumKind; value: number } | null {
  if (BULLET.test(text)) return { kind: 'bullet' };
  const m = NUMBERED.exec(text);
  if (!m) return null;
  const t = m[1];
  if (/^\d+$/.test(t)) return { kind: 'decimal', value: +t };
  if (/^[ivx]+$/.test(t) && (t.length > 1 || t === 'i')) return { kind: 'lowerRoman', value: romanValue(t) };
  if (/^[IVX]+$/.test(t) && (t.length > 1 || t === 'I')) return { kind: 'upperRoman', value: romanValue(t) };
  if (/^[a-z]$/.test(t)) return { kind: 'lowerLetter', value: t.charCodeAt(0) - 96 };
  if (/^[A-Z]$/.test(t) && m[2] === ')') return { kind: 'upperLetter', value: t.charCodeAt(0) - 64 };
  return null;
}

function stripMarker(runs: Run[]): Run[] {
  const out = runs.map((r) => ({ ...r }));
  let text = runsText(out);
  const m = BULLET.exec(text) ?? NUMBERED.exec(text);
  if (!m) return out;
  let cut = m[0].length;
  while (out.length && cut > 0) {
    const r = out[0];
    const len = r.tab ? 1 : r.text.length;
    if (len <= cut) { out.shift(); cut -= len; } else { r.text = r.text.slice(cut); cut = 0; }
  }
  while (out.length && (out[0].tab || !out[0].text.trim())) out.shift();
  if (out[0]) out[0].text = out[0].text.replace(/^\s+/, '');
  text = '';
  return out;
}

/** The width of the first word of a line, from its first item. */
function firstWordWidth(line: Line): number {
  const it = line.items.find((i) => !isWs(i.s));
  if (!it) return 0;
  const word = it.s.trimStart().split(/\s/)[0];
  return (it.w * word.length) / Math.max(1, it.s.length);
}

interface ParaMetrics { firstY: number; lastY: number; size: number; lh: number }

function buildParas(lines: Line[], region: Region, bodySize: number): { paras: Para[]; tops: number[]; bottoms: number[]; metrics: ParaMetrics[] } {
  const groups: Line[][] = [];
  for (const line of lines) {
    const cur = groups[groups.length - 1];
    const prev = cur?.[cur.length - 1];
    let brk = !prev;
    if (prev) {
      const pitch = line.y - prev.y;
      const curPitch = cur.length > 1 ? (prev.y - cur[0].y) / (cur.length - 1) : 0;
      const room = region.R - prev.x1;
      const sizeChange = Math.abs(line.size - prev.size) > Math.max(prev.size, line.size) * 0.12;
      const boldChange = prev.items.filter((i) => !isWs(i.s)).every((i) => i.bold) !== line.items.filter((i) => !isWs(i.s)).every((i) => i.bold);
      if (pitch > (curPitch ? curPitch * 1.25 : Math.max(prev.size, line.size) * 1.55)) brk = true;
      else if (curPitch && pitch < curPitch * 0.75) brk = true;
      else if (sizeChange) brk = true;
      else if (listMarker(line.text)) brk = true;
      else if (firstWordWidth(line) + line.size * 0.5 < room) brk = true;
      else if (line.x0 > prev.x0 + line.size * 1.5 && cur.length > 1) brk = true;
      else if (boldChange && room > line.size * 3) brk = true;
      else if (/\t/.test(runsText(lineRuns(line))) !== /\t/.test(runsText(lineRuns(prev)))) brk = true;
    }
    if (brk) groups.push([line]); else cur.push(line);
  }

  const paras: Para[] = [], tops: number[] = [], bottoms: number[] = [], metrics: ParaMetrics[] = [];
  const W = region.R - region.L;
  for (const g of groups) {
    // Join the lines into runs.
    let runs: Run[] = [];
    let tabs: Para['tabs'];
    g.forEach((line, i) => {
      const lr = lineRuns(line);
      if (!tabs && lr.some((r) => r.tab)) {
        // Tab stops where the text after each tab starts; the last one right-aligned if its text ends at the margin.
        const t = lr.filter((r) => r.tab && r.tabTo !== undefined);
        tabs = t.map((r, k) => {
          const last = k === t.length - 1;
          const after = runsText(lr.slice(lr.indexOf(r) + 1));
          return last && region.R - line.x1 < 3 && after.length < 40 ? { pos: Math.round(region.R - region.L), right: true } : { pos: Math.round(r.tabTo! - region.L) };
        }).filter((x) => x.pos > 0);
      }
      if (i > 0 && runs.length) {
        const last = runs[runs.length - 1];
        if (!last.tab && /[A-Za-z]-$/.test(last.text) && /^[a-z]/.test(runsText(lr))) last.text = last.text.slice(0, -1);
        else if (!last.tab && !/\s$/.test(last.text)) last.text += ' ';
      }
      runs.push(...lr);
    });
    // Merge neighbours with the same look.
    runs = runs.reduce<Run[]>((acc, r) => {
      const l = acc[acc.length - 1];
      if (l && !l.tab && !r.tab && !l.field && l.bold === r.bold && l.italic === r.italic && l.color === r.color && l.size === r.size && l.font === r.font && l.link === r.link && l.sup === r.sup) l.text += r.text;
      else acc.push({ ...r });
      return acc;
    }, []);
    const last = runs[runs.length - 1];
    if (last && !last.tab) last.text = last.text.replace(/\s+$/, '');

    const first = g[0];
    const size = median(g.map((l) => l.size));
    const lefts = g.map((l) => l.x0), rights = g.map((l) => l.x1);
    const leftGap = Math.min(...lefts) - region.L, rightGap = region.R - Math.max(...rights);
    let align: Para['align'] = 'left';
    const centred = (l: Line) => Math.abs((l.x0 - region.L) - (region.R - l.x1)) < Math.max(6, W * 0.04) && l.x0 - region.L > W * 0.06;
    if (g.every(centred)) align = 'center';
    else if (g.every((l) => region.R - l.x1 < 3) && leftGap > W * 0.25) align = 'right';
    else if (g.length > 2 && g.slice(0, -1).every((l) => region.R - l.x1 < 1.5)) align = 'justify';
    void rightGap;

    const p: Para = { kind: 'p', runs, align, indent: 0, firstLine: 0, spaceBefore: 0, tabs: tabs?.length ? tabs : undefined };
    if (align === 'left' || align === 'justify') {
      const rest = g.length > 1 ? Math.min(...g.slice(1).map((l) => l.x0)) : first.x0;
      p.indent = Math.max(0, Math.round(rest - region.L));
      p.firstLine = Math.round(first.x0 - rest);
      if (Math.abs(p.firstLine) < 2) p.firstLine = 0;
      if (p.indent < 2) p.indent = 0;
    }
    if (g.length > 1) {
      const pitch = (g[g.length - 1].y - first.y) / (g.length - 1);
      p.lineRatio = clamp(pitch / (size * first.lh), 0.8, 3);
    }
    const ratio = size / bodySize;
    const words = runsText(runs).split(/\s+/).length;
    if (g.length <= 3 && words <= 25) {
      if (ratio >= 1.5) p.heading = 1;
      else if (ratio >= 1.25) p.heading = 2;
      else if (ratio >= 1.1) p.heading = 3;
    }
    paras.push(p);
    tops.push(first.top);
    bottoms.push(g[g.length - 1].bottom);
    metrics.push({ firstY: first.y, lastY: g[g.length - 1].y, size: first.size, lh: first.lh });
  }
  return { paras, tops, bottoms, metrics };
}

// ---------------------------------------------------------------------------------------------
// Columns: a page set in two columns is read left column first, then right.

function columnSplit(items: RawItem[], w: number): number | null {
  const solid = items.filter((i) => !isWs(i.s));
  if (solid.length < 30) return null;
  let best = -1, bestCross = Infinity;
  for (let gx = w * 0.3; gx <= w * 0.7; gx += 2) {
    let cross = 0;
    for (const i of solid) if (i.x < gx - 1 && i.x + i.w > gx + 1) cross++;
    if (cross < bestCross) { bestCross = cross; best = gx; }
  }
  if (best < 0 || bestCross > Math.max(2, solid.length * 0.03)) return null;
  const left = solid.filter((i) => i.x + i.w <= best), right = solid.filter((i) => i.x >= best);
  const chars = (a: RawItem[]) => a.reduce((n, i) => n + i.s.length, 0);
  const total = chars(solid);
  if (chars(left) < total * 0.25 || chars(right) < total * 0.25) return null;
  const ll = makeLines(left), rl = makeLines(right);
  if (ll.length < 8 || rl.length < 8) return null;
  // In real columns, most left lines run up to the gutter.
  const edge = Math.max(...ll.map((l) => l.x1));
  const full = ll.filter((l) => edge - l.x1 < (edge - Math.min(...ll.map((m) => m.x0))) * 0.12).length;
  if (full < ll.length * 0.5) return null;
  // The two sides must sit side by side, not one above the other.
  const overlap = Math.min(ll[ll.length - 1].y, rl[rl.length - 1].y) - Math.max(ll[0].y, rl[0].y);
  if (overlap < 100) return null;
  return best;
}

// ---------------------------------------------------------------------------------------------
// The whole document

interface PageOut { blocks: { y: number; bottom: number; block: Block; m?: ParaMetrics }[]; header: Line[]; footer: Line[]; L: number; R: number; top: number; bottom: number }

export function layout(doc: RawDoc, notesIn: Set<NoteKey> = new Set()): DocModel {
  const notes = new Set(notesIn);
  // Body text size and font: what most characters use.
  const sizeCount = new Map<number, number>(), fontCount = new Map<string, number>();
  for (const p of doc.pages) for (const i of p.items) {
    if (isWs(i.s)) continue;
    const k = Math.round(i.size * 2) / 2;
    sizeCount.set(k, (sizeCount.get(k) ?? 0) + i.s.length);
    fontCount.set(i.font, (fontCount.get(i.font) ?? 0) + i.s.length);
  }
  const bodySize = [...sizeCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
  const bodyFont = [...fontCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';

  // Pass 1: tables, lines and repeated top/bottom lines on every page.
  const perPage = doc.pages.map((page) => {
    const grids = findGrids(page.segs);
    const inGrid = new Map<RawItem, number>();
    const usable = grids.filter((g) => {
      const inside = page.items.filter((i) => {
        const cx = i.x + i.w / 2, cy = i.y - i.size * 0.35;
        return cx > g.x0 - 1 && cx < g.x1 + 1 && cy > g.y0 - 1 && cy < g.y1 + 1;
      });
      return inside.some((i) => !isWs(i.s));
    });
    usable.forEach((g, gi) => {
      for (const i of page.items) {
        const cx = i.x + i.w / 2, cy = i.y - i.size * 0.35;
        if (cx > g.x0 - 1 && cx < g.x1 + 1 && cy > g.y0 - 1 && cy < g.y1 + 1) inGrid.set(i, gi);
      }
    });
    const flow = page.items.filter((i) => !inGrid.has(i));
    return { page, grids: usable, inGrid, flow, lines: makeLines(flow) };
  });

  const zone = (l: Line, h: number) => (l.bottom < h * 0.09 ? 'top' : l.top > h * 0.91 ? 'bottom' : null);
  const key = (t: string) => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const repeated = new Set<string>();
  if (doc.pages.length > 1) {
    const counts = new Map<string, number>();
    for (const pp of perPage) {
      const seen = new Set<string>();
      for (const l of pp.lines) { const z = zone(l, pp.page.h); if (z) seen.add(z + key(l.text)); }
      for (const s of seen) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    for (const [k, c] of counts) if (c >= Math.max(2, Math.ceil(doc.pages.length * 0.5))) repeated.add(k);
  }

  // The usual line spacing: from neighbouring lines of the same size.
  const ratios: number[] = [];
  for (const pp of perPage) for (let k = 1; k < pp.lines.length; k++) {
    const a = pp.lines[k - 1], b = pp.lines[k];
    const pitch = b.y - a.y;
    if (Math.abs(a.size - b.size) < 0.5 && pitch > a.size * 0.9 && pitch < a.size * 2.2) ratios.push(pitch / (a.size * a.lh));
  }
  const lineRatio = ratios.length >= 3 ? clamp(Math.round(median(ratios) * 100) / 100, 0.8, 2.5) : 1;

  // Pass 2: blocks per page.
  const pagesOut: PageOut[] = perPage.map((pp, pageIndex) => {
    const { page } = pp;
    const header: Line[] = [], footer: Line[] = [], body: Line[] = [];
    for (const l of pp.lines) {
      const z = zone(l, page.h);
      if (z && repeated.has(z + key(l.text))) (z === 'top' ? header : footer).push(l);
      else body.push(l);
    }
    const bodyItems = new Set(body.flatMap((l) => l.items));
    const all = body.length ? body : pp.lines;
    const L = all.length ? Math.min(...all.map((l) => l.x0), ...pp.grids.map((g) => g.x0)) : 72;
    const R = all.length ? Math.max(...all.map((l) => l.x1), ...pp.grids.map((g) => g.x1)) : page.w - 72;

    const blocks: PageOut['blocks'] = [];
    // Columns
    const split = columnSplit([...bodyItems], page.w);
    const regions: { items: RawItem[]; region: Region; order: number }[] = [];
    if (split !== null) {
      notes.add('columns');
      const items = [...bodyItems];
      const left = items.filter((i) => i.x + i.w <= split), right = items.filter((i) => i.x >= split);
      const span = items.filter((i) => !left.includes(i) && !right.includes(i));
      const ll = makeLines(left), rl = makeLines(right);
      const colTop = Math.min(ll[0]?.top ?? Infinity, rl[0]?.top ?? Infinity);
      regions.push({ items: span.filter((i) => i.y < colTop), region: { L, R }, order: 0 });
      regions.push({ items: left, region: { L, R: Math.max(...ll.map((l) => l.x1)) }, order: 1 });
      regions.push({ items: right, region: { L: Math.min(...rl.map((l) => l.x0)), R }, order: 2 });
      regions.push({ items: span.filter((i) => i.y >= colTop), region: { L, R }, order: 3 });
    } else regions.push({ items: [...bodyItems], region: { L, R }, order: 0 });

    let orderBase = 0;
    for (const reg of regions) {
      const lines = makeLines(reg.items);
      const { paras, tops, bottoms, metrics } = buildParas(lines, reg.region, bodySize);
      paras.forEach((p, i) => blocks.push({ y: orderBase + tops[i], bottom: orderBase + bottoms[i], block: p, m: metrics[i] }));
      orderBase += split !== null ? 100000 : 0;
    }
    // Tables
    pp.grids.forEach((g, gi) => {
      const rows: Cell[][] = g.spans.map((row) => row.map((span) => ({ paras: [], span })));
      const cellItems = rows.map((row) => row.map(() => [] as RawItem[]));
      for (const [item, idx] of pp.inGrid) {
        if (idx !== gi) continue;
        const cx = item.x + item.w / 2, cy = item.y - item.size * 0.35;
        let r = g.ys.findIndex((y, k) => k < g.ys.length - 1 && cy >= y - 1 && cy < g.ys[k + 1] + 1);
        if (r < 0) r = 0;
        let c = g.xs.findIndex((x, k) => k < g.xs.length - 1 && cx >= x - 1 && cx < g.xs[k + 1] + 1);
        if (c < 0) c = 0;
        // Find the merged cell that covers column c.
        let start = 0, ci = 0;
        for (; ci < g.spans[r].length; ci++) { if (c < start + g.spans[r][ci]) break; start += g.spans[r][ci]; }
        cellItems[r][Math.min(ci, g.spans[r].length - 1)].push(item);
      }
      rows.forEach((row, r) => {
        let start = 0;
        row.forEach((cell, ci) => {
          const x0 = g.xs[start], x1 = g.xs[start + cell.span];
          const y0 = g.ys[r], y1 = g.ys[r + 1];
          cell.paras = buildParas(makeLines(cellItems[r][ci]), { L: x0 + 2, R: x1 - 2 }, bodySize).paras;
          cell.paras.forEach((p) => { p.indent = Math.max(0, p.indent - 4); p.spaceBefore = 0; delete p.heading; });
          const area = (x1 - x0) * (y1 - y0);
          const shade = page.fills.find((f) => {
            const ox = Math.max(0, Math.min(f.x + f.w, x1) - Math.max(f.x, x0)), oy = Math.max(0, Math.min(f.y + f.h, y1) - Math.max(f.y, y0));
            return ox * oy > area * 0.7 && f.color !== 'ffffff';
          });
          if (shade) cell.shade = shade.color;
          start += cell.span;
        });
      });
      const cols = g.xs.slice(1).map((x, k) => x - g.xs[k]);
      blocks.push({ y: g.y0 + (split !== null && (g.x0 + g.x1) / 2 > split ? 200000 : 0), bottom: g.y1, block: { kind: 'table', cols, rows, spaceBefore: 0 } });
    });
    // Pictures
    for (const im of page.images) {
      if (im.w * im.h > page.w * page.h * 0.7 && body.length) { notes.add('background'); continue; }
      const cx = im.x + im.w / 2;
      // Centred on the page (text may not fill the width, so use the page's middle).
      const mid = page.w / 2, textW = page.w - 2 * L;
      const align: Img['align'] = Math.abs(cx - mid) < textW * 0.06 && im.w < textW * 0.9 ? 'center' : im.x - L > textW * 0.4 ? 'right' : 'left';
      blocks.push({ y: im.y + (split !== null && cx > split ? 200000 : 0), bottom: im.y + im.h, block: imgBlock(im, align) });
    }
    blocks.sort((a, b) => a.y - b.y);
    // Space above each block, from the gap on the page.
    // Between two paragraphs, use baselines: the extra space is whatever the normal line
    // spacing does not explain. Elsewhere, the gap between the boxes.
    let prev: (typeof blocks)[number] | null = null;
    for (const b of blocks) {
      const y = b.y % 100000;
      if (prev && y >= (prev.bottom % 100000) - 2) {
        let gap: number;
        if (b.m && prev.m && b.block.kind === 'p') {
          const ratio = b.block.lineRatio ?? lineRatio;
          gap = b.m.firstY - prev.m.lastY - b.m.size * b.m.lh * ratio;
        } else gap = y - (prev.bottom % 100000);
        b.block.spaceBefore = clamp(Math.round(gap), 0, 72);
      }
      prev = b;
    }
    if (pageIndex > 0 && blocks[0]) blocks[0].block.pageBreak = true;
    const tops = [...body.map((l) => l.top), ...pp.grids.map((g) => g.y0), ...page.images.map((i) => i.y)];
    const bots = [...body.map((l) => l.bottom), ...pp.grids.map((g) => g.y1), ...page.images.map((i) => i.y + i.h)];
    return { blocks, header, footer, L, R, top: tops.length ? Math.min(...tops) : 72, bottom: bots.length ? Math.max(...bots) : page.h - 72 };
  });

  // Lists: real Word lists where the numbering runs in order, plain text otherwise.
  let instance = 0;
  let open: { kind: ListInfo['kind']; next: number; inst: number; x: number } | null = null;
  for (const po of pagesOut) for (const b of po.blocks) {
    const p = b.block;
    if (p.kind !== 'p') { if (p.kind === 'table') open = null; continue; }
    const m = listMarker(runsText(p.runs));
    if (!m || p.heading) { if (!(p.indent > 0 && open)) open = null; continue; }
    const x = p.indent + p.firstLine;
    if (m.kind === 'bullet') {
      if (!open || open.kind !== 'bullet') open = { kind: 'bullet', next: 0, inst: ++instance, x };
    } else {
      const v = (m as { value: number }).value;
      if (open && open.kind === m.kind && open.next === v) open.next++;
      else if (v === 1) open = { kind: m.kind, next: 2, inst: ++instance, x };
      else { open = null; continue; }
    }
    const level = clamp(Math.round((x - open.x) / 18), 0, 2);
    p.list = { kind: open.kind, level, instance: open.inst };
    p.runs = stripMarker(p.runs);
    p.indent = 0; p.firstLine = 0;
  }

  // Only keep a paragraph's own line spacing where it differs from the usual.
  for (const po of pagesOut) for (const b of po.blocks) {
    const p = b.block;
    if (p.kind === 'p' && p.lineRatio !== undefined && Math.abs(p.lineRatio - lineRatio) < 0.08) delete p.lineRatio;
    if (p.kind === 'table') for (const row of p.rows) for (const c of row) for (const cp of c.paras) delete cp.lineRatio;
  }

  // Header and footer: taken from the first page that has them, with live page numbers.
  const pageField = (lines: Line[], pageNo: number, total: number, po: PageOut): Para[] =>
    lines.map((l) => {
      const runs: Run[] = [];
      let pageDone = false;
      for (const r of lineRuns(l)) {
        if (r.tab) { runs.push(r); continue; }
        let last = 0;
        r.text.replace(/\d+/g, (num, at: number) => {
          const v = +num;
          const field = !pageDone && v === pageNo ? 'page' : v === total && pageDone ? 'pages' : null;
          if (field) {
            if (at > last) runs.push({ ...r, text: r.text.slice(last, at) });
            runs.push({ ...r, text: num, field });
            last = at + num.length;
            if (field === 'page') pageDone = true;
          }
          return num;
        });
        if (last < r.text.length) runs.push({ ...r, text: r.text.slice(last) });
      }
      const W = po.R - po.L;
      const align: Para['align'] = Math.abs((l.x0 - po.L) - (po.R - l.x1)) < W * 0.05 && l.x0 - po.L > W * 0.05 ? 'center' : l.x0 - po.L > W * 0.5 ? 'right' : 'left';
      return { kind: 'p', runs, align, indent: 0, firstLine: 0, spaceBefore: 0 } as Para;
    });

  // Sections: a new one wherever the page size changes.
  const sections: Section[] = [];
  pagesOut.forEach((po, i) => {
    const page = doc.pages[i];
    let s = sections[sections.length - 1];
    const same = s && Math.abs(s.w - page.w) < 2 && Math.abs(s.h - page.h) < 2;
    if (!same) {
      s = { w: page.w, h: page.h, margins: { top: 72, right: 72, bottom: 72, left: 72, header: 36, footer: 36 }, blocks: [] };
      sections.push(s);
      if (po.blocks[0]) delete po.blocks[0].block.pageBreak;
      (s as Section & { _pages: PageOut[] })._pages = [];
    }
    (s as Section & { _pages: PageOut[] })._pages.push(po);
    s.blocks.push(...po.blocks.map((b) => b.block));
    if (!s.header && po.header.length) s.header = pageField(po.header, i + 1, doc.pages.length, po);
    if (!s.footer && po.footer.length) s.footer = pageField(po.footer, i + 1, doc.pages.length, po);
  });
  for (const s of sections as (Section & { _pages: PageOut[] })[]) {
    const ps = s._pages;
    const m = s.margins;
    m.left = clamp(Math.min(...ps.map((p) => p.L)), 18, 144);
    m.right = clamp(s.w - Math.max(...ps.map((p) => p.R)), 18, 144);
    m.top = clamp(Math.min(...ps.map((p) => p.top)) - 2, 18, 144);
    m.bottom = clamp(s.h - Math.max(...ps.map((p) => p.bottom)) - 2, 18, 144);
    const hl = ps.flatMap((p) => p.header), fl = ps.flatMap((p) => p.footer);
    if (hl.length) m.header = clamp(Math.min(...hl.map((l) => l.top)), 9, m.top);
    else m.header = Math.min(36, m.top / 2);
    if (fl.length) m.footer = clamp(s.h - Math.max(...fl.map((l) => l.bottom)), 9, m.bottom);
    else m.footer = Math.min(36, m.bottom / 2);
    // Keep pictures inside the text width.
    const maxW = s.w - m.left - m.right;
    for (const b of s.blocks) if (b.kind === 'img' && b.w > maxW) { b.h = (b.h * maxW) / b.w; b.w = maxW; }
    delete (s as Partial<typeof s>)._pages;
  }
  return { sections, bodySize, bodyFont, lineRatio, title: doc.title, notes };
}

function imgBlock(im: RawImage, align: Img['align']): Img {
  return { kind: 'img', data: im.data, type: im.type, w: im.w, h: im.h, align, spaceBefore: 0 };
}

export const _test = { makeLines, lineRuns, findGrids, listMarker, columnSplit };
export type { RawPage };
