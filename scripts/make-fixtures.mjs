// Builds the test documents in tests/fixtures/. All content is made up for testing.
// Run: npm run fixtures

import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, HeadingLevel, ImageRun,
  LevelFormat, Packer, PageBreak, PageNumber, PageOrientation, Paragraph, ShadingType, Table, TableCell,
  TableRow, TabStopType, TextRun, WidthType,
} from 'docx';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'fixtures');
mkdirSync(out, { recursive: true });

// Tiny PNG encoder, so the image fixtures need no extra package.
function png(w, h, pixel) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// A bar chart and a photo-like gradient landscape.
const chartPng = png(600, 360, (x, y) => {
  const bars = [120, 220, 180, 290, 250];
  const i = Math.floor((x - 40) / 110);
  const inBar = x > 40 && i >= 0 && i < 5 && (x - 40) % 110 < 80 && 340 - y < bars[i];
  if (y === 340 || x === 40) return [40, 40, 40];
  return inBar ? [70 + i * 30, 90, 200 - i * 20] : [250, 250, 250];
});
const scenePng = png(800, 450, (x, y) => {
  const sky = y < 260;
  const sun = (x - 600) ** 2 + (y - 120) ** 2 < 55 ** 2;
  if (sun) return [255, 200, 60];
  if (sky) return [120 + y / 4, 170 + y / 6, 235];
  const hill = y > 300 + 40 * Math.sin(x / 90);
  return hill ? [60, 130 + (x % 40), 70] : [90, 160, 90];
});

const FONT = 'Calibri';
const save = async (name, doc) => {
  writeFileSync(join(out, name), await Packer.toBuffer(doc));
  console.log('wrote', name);
};
const p = (text, opts = {}) => new Paragraph({ children: [new TextRun({ text, ...opts.run })], ...opts.para });
const bulletNumbering = {
  config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
      { level: 1, format: LevelFormat.BULLET, text: '◦', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1440, hanging: 360 } } } }] },
    { reference: 'numbers', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ],
};
const bullet = (text, level = 0) => new Paragraph({ numbering: { reference: 'bullets', level }, children: [new TextRun(text)] });
const numbered = (text) => new Paragraph({ numbering: { reference: 'numbers', level: 0 }, children: [new TextRun(text)] });
const styles = { default: { document: { run: { font: FONT, size: 22 } } } };

// 1. Resume
await save('resume.docx', new Document({
  creator: 'Shongken test', styles, numbering: bulletNumbering,
  sections: [{ children: [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: 'Riya Sharma', bold: true, size: 48, color: '2E2A5E' })] }),
    new Paragraph({ children: [
      new TextRun('Product designer · Pune, India · '),
      new ExternalHyperlink({ link: 'https://example.com/portfolio', children: [new TextRun({ text: 'example.com/portfolio', style: 'Hyperlink' })] }),
    ] }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Experience', color: '7B3FF2' })] }),
    new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 9000 }], children: [new TextRun({ text: 'Senior designer, Example Payments', bold: true }), new TextRun('\t2022 – present')] }),
    bullet('Led the redesign of the merchant dashboard used by small shops.'),
    bullet('Cut the steps to issue a refund from seven to three.'),
    bullet('Mentored two junior designers.', 1),
    new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 9000 }], children: [new TextRun({ text: 'Designer, Example Studio', bold: true }), new TextRun('\t2019 – 2022')] }),
    bullet('Designed mobile apps for retail and travel clients.'),
    bullet('Ran usability tests in Hindi and English.'),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Skills', color: '7B3FF2' })] }),
    new Paragraph({ children: [new TextRun({ text: 'Research, ', italics: true }), new TextRun('interaction design, prototyping, design systems, accessibility.')] }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Education', color: '7B3FF2' })] }),
    p('B.Des, Example Institute of Design, 2019'),
  ] }],
}));

// 2. Invoice with the rupee sign and a table
const cell = (text, o = {}) => new TableCell({
  width: { size: o.w ?? 2000, type: WidthType.DXA },
  shading: o.head ? { type: ShadingType.CLEAR, fill: 'E9E3F7', color: 'auto' } : undefined,
  children: [new Paragraph({ alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text, bold: !!o.head || !!o.bold })] })],
});
const rows = [
  ['Website design', '1', '₹45,000.00', '₹45,000.00'],
  ['Logo files', '1', '₹12,500.00', '₹12,500.00'],
  ['Hosting (12 months)', '12', '₹850.00', '₹10,200.00'],
  ['Content writing (pages)', '6', '₹1,500.00', '₹9,000.00'],
];
await save('invoice-inr.docx', new Document({
  creator: 'Shongken test', styles,
  sections: [{ children: [
    new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'TAX INVOICE', bold: true, size: 36 })] }),
    p('Example Traders Pvt. Ltd.', { run: { bold: true } }),
    p('12 MG Road, Bengaluru, Karnataka 560001'),
    p('GSTIN: 29ABCDE1234F1Z5 (sample)'),
    p(''),
    p('Bill to: Example Customer LLP, Ahmedabad, Gujarat'),
    p('Invoice no. INV-2026-0042 · Date: 20/12/2026'),
    p(''),
    new Table({
      width: { size: 9000, type: WidthType.DXA },
      rows: [
        new TableRow({ tableHeader: true, children: [cell('Item', { head: true, w: 4000 }), cell('Qty', { head: true, w: 1000, right: true }), cell('Rate', { head: true, right: true }), cell('Amount', { head: true, right: true })] }),
        ...rows.map((r) => new TableRow({ children: [cell(r[0], { w: 4000 }), cell(r[1], { w: 1000, right: true }), cell(r[2], { right: true }), cell(r[3], { right: true })] })),
        new TableRow({ children: [cell('Subtotal', { w: 4000, bold: true }), cell('', { w: 1000 }), cell(''), cell('₹76,700.00', { right: true, bold: true })] }),
        new TableRow({ children: [cell('GST 18%', { w: 4000 }), cell('', { w: 1000 }), cell(''), cell('₹13,806.00', { right: true })] }),
        new TableRow({ children: [cell('Total', { w: 4000, bold: true, head: true }), cell('', { w: 1000, head: true }), cell('', { head: true }), cell('₹90,506.00', { right: true, bold: true, head: true })] }),
      ],
    }),
    p(''),
    p('Amount in words: Rupees ninety thousand five hundred and six only.', { run: { italics: true } }),
    p('Pay by UPI or bank transfer within 15 days.'),
  ] }],
}));

// 3. Long report with header, footer and page numbers
const lorem = [
  'This section explains how the team measured the time people spend converting documents, and what changed after the new flow shipped.',
  'Most people converted one file at a time. A smaller group converted several files in a row, usually invoices or forms at the end of the month.',
  'Errors were rare, but when they happened people did not know what to do next. The new error messages name the problem and the fix.',
  'Phones made up a large share of visits. Large documents took longer on older phones, so the download size is now shown before starting.',
];
const reportChildren = [
  new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Quarterly document study')] }),
  p('A made-up report for testing headers, footers, page numbers, headings, lists and long text.'),
];
for (let s = 1; s <= 10; s++) {
  reportChildren.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: s > 1, children: [new TextRun(`${s}. Section ${s}`)] }));
  for (let k = 0; k < 4; k++) reportChildren.push(p(lorem[(s + k) % 4] + ' ' + lorem[(s + k + 1) % 4]));
  reportChildren.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`${s}.1 Findings`)] }));
  reportChildren.push(numbered('People finished faster when the file stayed on screen.'));
  reportChildren.push(numbered('Fewer people gave up on large files.'));
  reportChildren.push(numbered('Support questions about privacy went down.'));
  for (let k = 0; k < 3; k++) reportChildren.push(p(lorem[(s * 3 + k) % 4]));
}
await save('long-report.docx', new Document({
  creator: 'Shongken test', styles, numbering: bulletNumbering,
  sections: [{
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Quarterly document study · Internal', color: '666666', size: 18 })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 18 }),
    ] })] }) },
    children: reportChildren,
  }],
}));

// 4. Hindi and Gujarati, with the font names Word uses on Windows
const hi = (text, o = {}) => new TextRun({ text, font: { name: 'Nirmala UI', hint: 'cs' }, ...o });
await save('hindi-gujarati.docx', new Document({
  creator: 'Shongken test', styles, numbering: bulletNumbering,
  sections: [{ children: [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [hi('हिंदी में परीक्षण')] }),
    new Paragraph({ children: [hi('यह एक परीक्षण दस्तावेज़ है। इसमें हिंदी पाठ, संख्याएँ १२३४ और रुपये का चिह्न ₹ है। फ़ाइल आपके डिवाइस पर ही रहती है।')] }),
    new Paragraph({ children: [hi('संयुक्ताक्षर: क्षत्रिय, श्रद्धा, द्वार, हिन्दी, प्रज्ञा, त्र्यंबक।')] }),
    new Paragraph({ children: [hi('कुल राशि: ₹1,25,000 (एक लाख पच्चीस हज़ार रुपये)', { bold: true })] }),
    new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: [hi('पहला बिंदु')] }),
    new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: [hi('दूसरा बिंदु')] }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'ગુજરાતીમાં પરીક્ષણ', font: { name: 'Shruti', hint: 'cs' } })] }),
    new Paragraph({ children: [new TextRun({ text: 'આ એક પરીક્ષણ દસ્તાવેજ છે. તેમાં ગુજરાતી લખાણ, આંકડા ૧૨૩૪ અને રૂપિયાનું ચિહ્ન ₹ છે.', font: { name: 'Shruti', hint: 'cs' } })] }),
    new Paragraph({ children: [new TextRun({ text: 'જોડાક્ષર: ક્ષમા, જ્ઞાન, શ્રી, દ્વાર, પ્રેમ.', font: { name: 'Shruti', hint: 'cs' } })] }),
    new Paragraph({ children: [new TextRun({ text: 'કુલ રકમ: ₹45,500', bold: true, font: { name: 'Shruti', hint: 'cs' } })] }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Mixed line')] }),
    new Paragraph({ children: [new TextRun('Invoice total '), hi('कुल'), new TextRun(' / '), new TextRun({ text: 'કુલ', font: { name: 'Shruti', hint: 'cs' } }), new TextRun(': ₹9,999')] }),
  ] }],
}));

// 5. Images and a landscape section
await save('images-landscape.docx', new Document({
  creator: 'Shongken test', styles,
  sections: [
    { children: [
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Portrait page with images')] }),
      p('A bar chart image follows.'),
      new Paragraph({ children: [new ImageRun({ type: 'png', data: chartPng, transformation: { width: 400, height: 240 } })] }),
      p('A scene image, centred.'),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: scenePng, transformation: { width: 480, height: 270 } })] }),
    ] },
    { properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } }, children: [
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Landscape page')] }),
      p('This page is landscape. The wide table below should fit across the page.'),
      new Table({
        width: { size: 13000, type: WidthType.DXA },
        rows: [0, 1, 2, 3].map((r) => new TableRow({ children: ['Region', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Total'].map((h, c) =>
          cell(r === 0 ? h : c === 0 ? ['North', 'South', 'West'][r - 1] : String((r * 37 + c * 11) % 90 + 10), { head: r === 0, w: 1625, right: c > 0 })) })),
      }),
      new Paragraph({ children: [new PageBreak()] }),
      p('Second landscape page with the chart again.'),
      new Paragraph({ children: [new ImageRun({ type: 'png', data: chartPng, transformation: { width: 600, height: 360 } })] }),
    ] },
  ],
}));

// 6. Broken inputs
const resume = readFileSync(join(out, 'resume.docx'));
writeFileSync(join(out, 'corrupt.docx'), resume.subarray(0, Math.floor(resume.length / 2)));
writeFileSync(join(out, 'empty.docx'), Buffer.alloc(0));
writeFileSync(join(out, 'not-a-word-file.docx'), 'This is a plain text file with a .docx name.\n');
console.log('wrote corrupt.docx, empty.docx, not-a-word-file.docx');

// 7. Fonts the converter does not have (Georgia, Aptos): the tool must warn before download.
await save('other-fonts.docx', new Document({
  styles: { default: { document: { run: { font: 'Aptos', size: 22 } } } },
  sections: [{ children: [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Quarterly letter', font: 'Georgia' })] }),
    p('This paragraph uses Aptos, the newer Word default font.'),
    p('This one uses Georgia.', { run: { font: 'Georgia' } }),
    p('And this one uses Calibri, which the converter can match.', { run: { font: 'Calibri' } }),
  ] }],
}));

// 8. A password-locked Word file (password: test1234). Needs Python's msoffcrypto-tool (MIT).
import { execFileSync } from 'node:child_process';
try {
  execFileSync('python3', ['-c', `
import sys
from msoffcrypto.format.ooxml import OOXMLFile
src, dst = sys.argv[1], sys.argv[2]
f = OOXMLFile(open(src, 'rb'))
with open(dst, 'wb') as o: f.encrypt('test1234', o)
`, join(out, 'resume.docx'), join(out, 'locked.docx')]);
  console.log('wrote locked.docx (password test1234)');
} catch {
  console.log('skipped locked.docx: run "pip install msoffcrypto-tool" first');
}
