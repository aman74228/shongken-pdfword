// Writes the rebuilt document as a real, editable Word file with the open-source docx library.

import {
  AlignmentType, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber, PageOrientation,
  Paragraph, ShadingType, Tab, TabStopType, Table, TableCell, TableRow, TextRun, WidthType, Header, Footer, BorderStyle, LineRuleType,
  type IParagraphOptions, type ParagraphChild,
} from 'docx';
import type { DocModel, Para, Run, Block, Section } from './layout';

const tw = (pt: number) => Math.round(pt * 20);

// Fonts the PDF used, mapped back to the names Word knows.
const FONT_MAP: [RegExp, string][] = [
  [/^carlito/i, 'Calibri'], [/^caladea/i, 'Cambria'],
  [/^liberation ?sans ?narrow|^arialnarrow/i, 'Arial Narrow'], [/^liberation ?sans|^arialmt|^arial/i, 'Arial'],
  [/^liberation ?serif|^timesnewroman|^times/i, 'Times New Roman'], [/^liberation ?mono|^couriernew|^courier/i, 'Courier New'],
  [/^helvetica/i, 'Arial'], [/^calibri/i, 'Calibri'], [/^cambria/i, 'Cambria'], [/^georgia/i, 'Georgia'], [/^verdana/i, 'Verdana'],
  [/^dejavu ?sans ?mono/i, 'DejaVu Sans Mono'], [/^dejavu ?sans/i, 'DejaVu Sans'], [/^dejavu ?serif/i, 'DejaVu Serif'],
  [/^segoeui/i, 'Segoe UI'], [/^aptos/i, 'Aptos'],
];
export function wordFont(pdfName: string): string | undefined {
  const raw = pdfName.replace(/^[A-Z]{6}\+/, '');
  const n = raw.replace(/[-,](bold|italic|oblique|regular|roman|medium|light|semibold|black|heavy|book|demi|it|bd|bi)+.*$/i, '').replace(/(PS)?MT$/, '');
  if (!n || /^g_d\d|^sans-serif|^serif|^monospace/i.test(n)) return undefined;
  for (const [re, name] of FONT_MAP) if (re.test(n)) return name;
  // Split joined names, "NotoSansDevanagari" → "Noto Sans Devanagari".
  return n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
}

function runChildren(runs: Run[], bodySize: number, bodyFont?: string): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const font = wordFont(r.font);
    const opts = {
      bold: r.bold || undefined, italics: r.italic || undefined,
      color: r.color && r.color !== '000000' ? r.color : undefined,
      size: Math.round(r.size * 2) !== Math.round(bodySize * 2) ? Math.round(r.size * 2) : undefined,
      font: font && font !== bodyFont ? font : undefined,
      superScript: r.sup || undefined,
    };
    if (r.tab) { out.push(new TextRun({ ...opts, children: [new Tab()] })); continue; }
    if (r.field) { out.push(new TextRun({ ...opts, children: [r.field === 'page' ? PageNumber.CURRENT : PageNumber.TOTAL_PAGES] })); continue; }
    if (r.link) {
      const group = [new TextRun({ ...opts, text: r.text, style: 'Hyperlink' })];
      while (i + 1 < runs.length && runs[i + 1].link === r.link && !runs[i + 1].tab && !runs[i + 1].field) {
        const n = runs[++i];
        group.push(new TextRun({ bold: n.bold || undefined, italics: n.italic || undefined, text: n.text, style: 'Hyperlink' }));
      }
      out.push(new ExternalHyperlink({ link: r.link, children: group }));
      continue;
    }
    out.push(new TextRun({ ...opts, text: r.text }));
  }
  return out;
}

const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED } as const;
const HEAD = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 } as const;

function para(p: Para, m: DocModel): Paragraph {
  const opts: IParagraphOptions = {
    children: runChildren(p.runs, m.bodySize, wordFont(m.bodyFont)),
    alignment: p.align === 'left' ? undefined : ALIGN[p.align],
    heading: p.heading ? HEAD[p.heading] : undefined,
    pageBreakBefore: p.pageBreak || undefined,
    indent: !p.list && (p.indent || p.firstLine)
      ? { left: tw(p.indent), ...(p.firstLine > 0 ? { firstLine: tw(p.firstLine) } : p.firstLine < 0 ? { hanging: tw(-p.firstLine) } : {}) }
      : undefined,
    spacing: {
      before: tw(p.spaceBefore), after: 0,
      ...(p.lineRatio ? { line: Math.round(240 * p.lineRatio), lineRule: LineRuleType.AUTO } : {}),
    },
    numbering: p.list ? { reference: p.list.kind, level: p.list.level, instance: p.list.instance } : undefined,
    tabStops: p.tabs?.map((t) => ({ type: t.right ? TabStopType.RIGHT : TabStopType.LEFT, position: tw(t.pos) })),
  };
  return new Paragraph(opts);
}

function blocks(list: Block[], m: DocModel): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const b of list) {
    if (b.kind === 'p') out.push(para(b, m));
    else if (b.kind === 'img') {
      out.push(new Paragraph({
        pageBreakBefore: b.pageBreak || undefined,
        alignment: b.align === 'left' ? undefined : ALIGN[b.align],
        spacing: { before: tw(b.spaceBefore), after: 0 },
        children: [new ImageRun({ type: b.type, data: b.data, transformation: { width: Math.round((b.w * 96) / 72), height: Math.round((b.h * 96) / 72) } })],
      }));
    } else {
      if (b.pageBreak || b.spaceBefore > 4) {
        out.push(new Paragraph({ pageBreakBefore: b.pageBreak || undefined, spacing: { before: 0, after: 0, line: Math.max(20, tw(Math.min(b.spaceBefore, 24))), lineRule: LineRuleType.EXACT }, children: [] }));
      }
      const border = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
      out.push(new Table({
        columnWidths: b.cols.map(tw),
        width: { size: tw(b.cols.reduce((a, c) => a + c, 0)), type: WidthType.DXA },
        borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
        rows: b.rows.map((row) => new TableRow({
          children: row.map((cell, ci) => {
            const start = row.slice(0, ci).reduce((a, c) => a + c.span, 0);
            const width = b.cols.slice(start, start + cell.span).reduce((a, c) => a + c, 0);
            return new TableCell({
              columnSpan: cell.span > 1 ? cell.span : undefined,
              width: { size: tw(width), type: WidthType.DXA },
              shading: cell.shade ? { fill: cell.shade, type: ShadingType.CLEAR, color: 'auto' } : undefined,
              margins: { top: 40, bottom: 40, left: 80, right: 80 },
              children: cell.paras.length ? cell.paras.map((p) => para(p, m)) : [new Paragraph({})],
            });
          }),
        })),
      }));
    }
  }
  return out;
}

const listLevels = (kind: string) => {
  const bullets = ['•', '◦', '▪'];
  const fmt = { decimal: LevelFormat.DECIMAL, lowerLetter: LevelFormat.LOWER_LETTER, upperLetter: LevelFormat.UPPER_LETTER, lowerRoman: LevelFormat.LOWER_ROMAN, upperRoman: LevelFormat.UPPER_ROMAN } as Record<string, (typeof LevelFormat)[keyof typeof LevelFormat]>;
  return [0, 1, 2].map((level) => ({
    level,
    format: kind === 'bullet' ? LevelFormat.BULLET : fmt[kind],
    text: kind === 'bullet' ? bullets[level] : `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 360 * (level + 1) + 360, hanging: 360 } } },
  }));
};

function section(s: Section, m: DocModel) {
  const landscape = s.w > s.h;
  const mk = (ps?: Para[]) => (ps?.length ? ps.map((p) => para(p, m)) : undefined);
  const header = mk(s.header), footer = mk(s.footer);
  return {
    properties: {
      page: {
        size: { width: tw(Math.min(s.w, s.h)), height: tw(Math.max(s.w, s.h)), orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
        margin: { top: tw(s.margins.top), right: tw(s.margins.right), bottom: tw(s.margins.bottom), left: tw(s.margins.left), header: tw(s.margins.header), footer: tw(s.margins.footer) },
      },
    },
    headers: header ? { default: new Header({ children: header }) } : undefined,
    footers: footer ? { default: new Footer({ children: footer }) } : undefined,
    children: blocks(s.blocks, m),
  };
}

export async function buildDocx(m: DocModel): Promise<ArrayBuffer> {
  const font = wordFont(m.bodyFont) ?? 'Calibri';
  const doc = new Document({
    creator: 'Shongken PDF',
    title: m.title,
    styles: {
      default: {
        document: { run: { font, size: Math.round(m.bodySize * 2) }, paragraph: { spacing: { after: 0, line: Math.round(240 * m.lineRatio), lineRule: LineRuleType.AUTO } } },
        heading1: { run: { font, color: '000000' }, paragraph: { spacing: { after: 0 }, keepNext: true } },
        heading2: { run: { font, color: '000000' }, paragraph: { spacing: { after: 0 }, keepNext: true } },
        heading3: { run: { font, color: '000000' }, paragraph: { spacing: { after: 0 }, keepNext: true } },
        hyperlink: { run: { color: '0563C1', underline: {} } },
      },
    },
    numbering: { config: ['bullet', 'decimal', 'lowerLetter', 'upperLetter', 'lowerRoman', 'upperRoman'].map((k) => ({ reference: k, levels: listLevels(k) })) },
    sections: m.sections.map((s) => section(s, m)),
  });
  return Packer.toArrayBuffer(doc);
}
