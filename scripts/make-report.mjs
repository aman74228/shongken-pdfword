// Writes the plain-English progress report for Aman (Phases 0 to 5) as a Word file, with the
// docx library. Usage: node scripts/make-report.mjs  →  docs/Shongken-PDF-progress-report.docx
import { readFileSync, writeFileSync } from 'node:fs';
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, HeadingLevel, ImageRun, LevelFormat,
  LineRuleType, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';

const LIVE = 'https://aman74228.github.io/shongken-pdfword/';
const INK = '0B0910', MUTED = '5D5470', PURPLE = '5A2BC4', PANEL = 'F1EDF8', LINE = 'E2DCEF';

const p = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 140 }, ...opts });
/** **bold** inside text becomes a bold run. */
function runs(text) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) => (t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun(t)));
}
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: true });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const bullets = (items) => items.map((t) => new Paragraph({ children: runs(t), numbering: { reference: 'dots', level: 0 }, spacing: { after: 80 } }));
let listNo = 0;
const steps = (items) => { const instance = ++listNo; return items.map((t) => new Paragraph({ children: runs(t), numbering: { reference: 'nums', level: 0, instance }, spacing: { after: 80 } })); };
const link = (text, url) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink' })] });
function image(path, widthPx, caption) {
  const png = readFileSync(path);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  const width = Math.min(widthPx, 600);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [new ImageRun({ type: 'png', data: png, transformation: { width, height: Math.round((width * h) / w) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: caption, italics: true, color: MUTED, size: 20 })] }),
  ];
}
const cell = (text, head = false, width) => new TableCell({
  width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
  shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: PANEL } : undefined,
  margins: { top: 80, bottom: 80, left: 120, right: 120 },
  children: [new Paragraph({ children: head ? [new TextRun({ text, bold: true })] : runs(text) })],
});
function table(head, rows, widths) {
  const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: [new TableRow({ tableHeader: true, children: head.map((t, i) => cell(t, true, widths?.[i])) }), ...rows.map((r) => new TableRow({ children: r.map((t, i) => cell(t, false, widths?.[i])) }))],
  });
}
const gap = () => new Paragraph({ spacing: { after: 120 }, children: [] });
const callout = (text) => new Paragraph({
  children: runs(text), spacing: { before: 120, after: 200 }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: PANEL },
  border: { left: { style: BorderStyle.SINGLE, size: 24, color: '7B3FF2', space: 8 } }, indent: { left: 160, right: 160 },
});

const children = [
  // ---- Cover
  new Paragraph({ spacing: { before: 1600, after: 200 }, children: [new TextRun({ text: 'Shongken PDF', bold: true, size: 64, color: INK })] }),
  new Paragraph({ spacing: { after: 400 }, children: [new TextRun({ text: 'What was built in Phases 0 to 5, in plain English', size: 32, color: PURPLE })] }),
  p('For: Aman'),
  p('Date: 20 December 2026'),
  new Paragraph({ spacing: { after: 140 }, children: [new TextRun('Live site: '), link(LIVE, LIVE)] }),
  callout('**In one line:** the site now has 8 working tools (Word to PDF, PDF to Word, merge, split, reorder, rotate, JPG to PDF and PDF to JPG), plus About, Privacy, Terms, Contact and Licences pages. Every tool works inside the visitor’s browser, so no file is ever uploaded. It is free to run and was tested in Chrome, Firefox and Safari’s engine.'),

  // ---- Summary
  h1('1. The short version'),
  p('You asked me to carry on from Phase 3 through Phase 5 without stopping, make the decisions myself, and write this report. Here is where things stand.'),
  table(['Phase', 'What it was', 'Status'], [
    ['0. Proof', 'Test whether full Word to PDF can run in a browser', 'Done. LibreOffice works, also on your iPhone 15'],
    ['1. Design', 'Colours, type, components and the homepage', 'Done, with your later changes (light sections, more motion)'],
    ['2. Word to PDF', 'The complete Word to PDF tool', 'Done and live'],
    ['3. PDF to Word', 'The complete PDF to Word tool', 'Done and live (finished tonight)'],
    ['4. Extra tools', 'Merge, split, reorder, rotate, JPG to PDF, PDF to JPG', 'Done and live (tonight)'],
    ['5. Pages and SEO', 'About, Privacy, Terms, Contact, Licences, 404, search setup', 'Done and live (tonight)'],
    ['6. Final checks', 'Full checks and the move to Cloudflare and a .com', 'Not started. Waiting for you'],
  ], [18, 52, 30]),
  gap(),
  h2('What I would like you to do first'),
  ...steps([
    'Open the live site on your phone and computer and try each tool with your own files.',
    'Read section 9, “Decisions I made for you”, and tell me if you want any changed.',
    'Answer the questions in section 10 (contact email, and a few wording points).',
    'Tell me to start Phase 6 when you are happy.',
  ]),

  // ---- How it works
  h1('2. How the site works, without jargon'),
  p('Most converter websites ask you to upload your file to their computer (a “server”), convert it there and send it back. Shongken PDF does not. When you choose a file, the web page loads the converter into your own browser and runs it there. The file is read from your device, changed on your device and saved to your device.'),
  p('This matters for three reasons:'),
  ...bullets([
    '**Privacy.** Resumes, invoices and contracts never leave the visitor’s phone or computer. We can honestly say so, and anyone can check it.',
    '**Zero cost.** There is no server doing the work, so there is nothing to pay for as more people use it.',
    '**Speed.** Small jobs finish in under a second because nothing has to travel over the internet.',
  ]),
  p('The trade-off is that the visitor’s device does the work. For Word to PDF that means a one-time download of about 74 MB (it is then saved on the device) and about 1 GB of memory. The other tools are small and start straight away.'),
  h2('The building blocks'),
  p('All of these are free, open-source projects that allow commercial use. Each is served from our own site, never from someone else’s.'),
  table(['Piece', 'What it does for us', 'Licence'], [
    ['LibreOffice (browser version)', 'Turns Word files into PDFs that look like the original', 'MPL-2.0'],
    ['pdf.js (from Mozilla, the PDF reader in Firefox)', 'Reads PDFs: text, pictures, page previews', 'Apache-2.0'],
    ['docx', 'Writes Word files for PDF to Word', 'MIT'],
    ['pdf-lib', 'Copies, turns and joins PDF pages for the page tools', 'MIT'],
    ['coi-serviceworker', 'A small helper that lets LibreOffice run safely in the page', 'MIT'],
    ['Motion', 'The page animations', 'MIT'],
    ['Astro', 'Builds the website itself', 'MIT'],
    ['Schibsted Grotesk and Noto fonts', 'The site font, and fonts for Hindi and Gujarati', 'OFL'],
  ], [32, 50, 18]),

  // ---- Phase 0
  h1('3. Phase 0: can Word to PDF really run in a browser?'),
  p('Before designing anything, I tested the two engines you had found, on test files I made: a resume, an invoice with ₹ and a table, a 10-page report with “Page X of Y”, a Hindi and Gujarati document, a file with pictures and landscape pages, an old .doc, and broken files.'),
  table(['', 'LibreOffice in the browser', 'The light “Quick mode” engine'], [
    ['Looks like desktop Word/LibreOffice', 'Yes, on every file', 'Lost something on 4 of 5 files'],
    ['₹ sign, Hindi, Gujarati', 'Kept (after adding Noto fonts)', 'Lost'],
    ['Page numbers', 'Kept', 'Lost'],
    ['Download', '74 MB once, then saved', '2 MB'],
  ], [34, 33, 33]),
  gap(),
  p('**Decision:** LibreOffice is the only Word to PDF engine. Quick mode was dropped, because it silently lost text, and the brief says never to fail silently.'),
  p('**Problems found and fixed:**'),
  ...bullets([
    'LibreOffice froze on damaged files, and turned empty or plain text files into PDFs. Now every file is checked first, and the user gets a clear message instead.',
    'On your iPhone 15 the converter would not start. The cause was a setting in the helper script that iPhone Safari does not support. After the fix your iPhone converted every test file, with results identical to the desktop.',
  ]),

  // ---- Phase 1
  h1('4. Phase 1: the design'),
  p('I set up the design system (colours, type sizes, spacing, rounded panels and buttons) and built the homepage. The palette is your dark purple, black and purple, kept flat with no gradients or glows. The site font is Schibsted Grotesk, saved on our own site.'),
  p('The **signature moment** is the small pill in the headline where a Word page folds into a PDF page. The same fold is used as the progress indicator while a file converts, so the brand idea and the product are one thing.'),
  p('After your feedback that the first version felt too dark and still, I made these changes, which you approved:'),
  ...bullets([
    'The page now alternates dark sections with light, off-white ones.',
    'The Word, PDF and lavender tints are used more widely.',
    'Gentle entrance and scroll animations, which switch off for people who ask their device for less motion.',
    'The headline is “Word ⟷ PDF, and back.” with “Your file never leaves your device.”',
  ]),
  ...image('docs/phase-1/home-1440x900.png', 560, 'The homepage at 1440 × 900. The file picker is fully visible without scrolling.'),

  // ---- Phase 2
  h1('5. Phase 2: Word to PDF'),
  p('The tool page works in one screen that changes as you go: choose a file, see it, convert, download.'),
  ...bullets([
    'Choose, drag in, or add several .docx or .doc files. They convert one after another and each PDF downloads when ready.',
    'Every file is checked first. Empty, wrong type, damaged, too large and locked files get a clear message and a next step.',
    '**Password-locked Word files:** the visitor types the password and the file is unlocked on their device, then converted. LibreOffice cannot do this itself, so I added it.',
    '**Warnings before download** when something may not come through: fonts the converter does not have, languages with no font yet (for example Bengali or Tamil), charts, and old .doc files.',
    'On phones or with data saver on, the site asks before the 74 MB first download.',
    'A file chosen on the homepage carries over to the tool page, and the stored copy is deleted straight away.',
  ]),
  p('**File size limit: 30 MB.** I measured it: 35 MB worked, 40 MB ran out of memory, so 30 MB leaves a safety margin.'),
  ...image('docs/phase-2/desktop-4-done.png', 260, 'Word to PDF, done: a preview of page 1, the page count, size and the download button.'),

  // ---- Phase 3
  h1('6. Phase 3: PDF to Word'),
  p('This is the harder direction. A PDF only knows where each letter sits on a page; it does not know what a paragraph, heading or table is. The tool reads every piece of text, picture, line and link, and rebuilds a real Word document from them:'),
  ...bullets([
    'Lines are joined back into paragraphs you can edit, not one text box per line.',
    'Headings are found from text size. Bold, italic, colour, alignment and fonts are kept.',
    'Bullet and numbered lists become real Word lists.',
    'Tables with ruled lines become real Word tables, including merged cells and shading.',
    'Pictures, links, page breaks, landscape pages, headers and footers are kept. “Page 3 of 10” becomes a live page number.',
    'Scanned PDFs are recognised and explained (they are pictures of paper, so there is no text to convert yet).',
    'Locked PDFs ask for the password. The site never tries to break one.',
  ]),
  p('**Hindi and Gujarati** needed special work. PDFs store these scripts in a way that the reading library ignored, so the words came out scrambled. I added a small fix to it. Now the words come through correctly, though a few may have a stray space; the visitor is told when this may happen.'),
  p('**Speed:** a 600-page PDF converts in about 2 seconds on a computer; a 121 MB PDF with big photos in 16 to 28 seconds. The limit is 100 MB per file, to leave room for phones.'),
  ...image('docs/phase-3/compare-invoice-inr-p1.png', 520, 'The original PDF (left) and our Word file opened in LibreOffice (right). The table, ₹ amounts and shading are kept.'),

  // ---- Phase 4
  h1('7. Phase 4: six page tools'),
  table(['Tool', 'What it does'], [
    ['Merge PDF', 'Join two or more PDFs in the order you set, with arrows or by dragging.'],
    ['Split PDF', 'Tap pages or type ranges such as “2-4, 7”. Get one PDF, one per range, or one per page (in a zip).'],
    ['Reorder pages', 'Move, remove and turn pages, then save.'],
    ['Rotate PDF', 'Turn single pages or all pages.'],
    ['JPG to PDF', 'One page per photo. Page size the same as the photo, A4 or Letter, with an optional white border.'],
    ['PDF to JPG', 'Each page as a picture, at normal or high quality. One page gives a JPG; several give a zip.'],
  ], [25, 75]),
  gap(),
  ...bullets([
    '**No quality loss:** merge, split, reorder and rotate copy pages exactly as they are. Photos go into JPG to PDF without being squeezed again.',
    '**Fast:** merging two PDFs of 120 MB each took about 2 seconds on a computer.',
    '**Works without a mouse:** every page and file has buttons, so the tools work with a keyboard and screen readers. Dragging is only a shortcut.',
    'The homepage now shows the two converters large, with the six page tools below.',
  ]),
  ...image('docs/phase-4/organize-desktop.png', 300, 'Reorder pages: each page has turn, move and remove buttons. Page 3 has been turned.'),
  ...image('docs/phase-4/home-tools-desktop.png', 460, 'The tools section on the homepage.'),

  // ---- Phase 5
  h1('8. Phase 5: pages, writing and search'),
  h2('New pages'),
  ...bullets([
    '**About:** why the site exists and how it works.',
    '**Privacy:** exactly what happens to files (nothing leaves the device), what is saved in the browser and why, and that there are no cookies, analytics or ads.',
    '**Terms:** short, plain terms. Free to use, files stay yours, check important results, no warranty.',
    '**Contact:** points to GitHub for reporting problems, with a warning not to attach private documents.',
    '**Licences:** every library and font with its licence and full licence text. It is built automatically from the installed packages, so it stays correct.',
    '**404:** a friendly “page not here” page with links to every tool.',
  ]),
  h2('Search engines (SEO)'),
  p('Search engines read some hidden information on each page. Here is what is now in place:'),
  ...bullets([
    'Every page has its own title, description and main heading, so Google can tell them apart.',
    'Each tool page explains how to use it, what converts well, its known limits, and answers real questions.',
    '“Structured data” tells Google that this is a free web app, and which questions each page answers. There are no fake ratings.',
    'A sitemap lists every page, and a share picture appears when a page link is posted on WhatsApp, LinkedIn or X.',
    'While the site is on the temporary GitHub link, every page tells search engines not to list it yet. One switch turns listing on after the move to the .com.',
  ]),
  h2('Quality scores'),
  p('Google’s Lighthouse test on a simulated phone, with listing switched on as it will be after the move:'),
  table(['Page', 'Speed', 'Accessibility', 'Best practice', 'SEO'], [
    ['Home', '99', '100', '100', '100'],
    ['Word to PDF', '99', '100', '100', '100'],
    ['PDF to Word', '100', '100', '100', '100'],
    ['Merge, Split, JPG to PDF', '100', '100', '100', '100'],
    ['Privacy, Licences', '100', '100', '100', '100'],
  ], [32, 17, 17, 17, 17]),
  gap(),
  p('The brief’s target was 95 or more in every category. The main content appears in 1.2 to 2.0 seconds (target: under 2.5), and nothing jumps around while loading.'),

  // ---- Decisions
  h1('9. Decisions I made for you'),
  p('You asked me to decide without asking. These are the choices worth knowing about. Any of them can be changed.'),
  table(['Decision', 'Why'], [
    ['Dropped “Quick mode” for Word to PDF', 'It silently lost ₹, Hindi, Gujarati and page numbers. LibreOffice alone is reliable.'],
    ['File size limits: Word to PDF 30 MB, PDF to Word 100 MB, page tools 200 MB per PDF and 50 MB per picture', 'Set from real tests with a safety margin, as the brief asks, not guessed.'],
    ['Locked PDFs are refused by the page tools', 'Unlocking for these tools is not built yet. The message tells people how to remove the password themselves.'],
    ['“Rotate” and “Reorder” are two pages built on one tool', 'People search for them separately, so each gets its own page and wording.'],
    ['JPG to PDF also accepts PNG, WebP and GIF (and iPhone HEIC in Safari)', 'People rarely know the format of their photos.'],
    ['Contact goes to GitHub issues', 'No public email was given, and I did not want to publish yours without asking.'],
    ['Privacy and Terms written in plain language', 'They are honest and readable, but are not legal advice.'],
    ['Each phase merged straight into the live site', 'As you asked, so you can test everything tomorrow.'],
  ], [40, 60]),

  // ---- Limits
  h1('10. What does not work yet, and questions for you'),
  h2('Known limits'),
  ...bullets([
    '**Phones:** you tested Word to PDF on your iPhone 15. Android and the new tools have not been tried on a real phone yet.',
    'Word to PDF needs about 1 GB of memory, so very old phones may not manage it. They get a clear message, not a broken file.',
    'PDF to Word: scanned PDFs cannot be converted (that needs text recognition, “OCR”). Two-column pages come out as one column. Charts drawn with lines are left out.',
    'Hindi and Gujarati in PDF to Word: a few words may get a stray space.',
    'Page tools: locked PDFs are not supported yet; bookmarks and form fields are not carried over.',
    'Languages such as Bengali, Tamil and Telugu do not have fonts in Word to PDF yet. People are warned before they download.',
  ]),
  h2('Questions for you'),
  ...steps([
    '**Contact:** should the Contact page show an email address? If yes, which one?',
    '**About page:** it calls Shongken “a small independent studio”. Do you want to say more about yourself, or less?',
    '**Legal pages:** please have Privacy and Terms checked before ads are added.',
    '**Next tools:** after Phase 6, which matter most to you? For example compress PDF, unlock or protect PDF, or text recognition for scans.',
  ]),
  h2('Phase 6, next'),
  p('Phase 6 is the full check: every page and tool on real phones and in all browsers, accessibility, a final privacy check of the network traffic, and a step-by-step checklist for moving to Cloudflare Pages and a .com domain (needed before ads, because GitHub Pages does not allow running a business).'),

  // ---- Glossary
  h1('11. Words you may see in my messages'),
  table(['Word', 'Meaning'], [
    ['Browser', 'The app you use for websites: Chrome, Safari, Firefox, Edge.'],
    ['Server / upload', 'Another company’s computer that receives your file. Shongken PDF does not use one.'],
    ['Engine', 'The part that does the converting, for example LibreOffice.'],
    ['Web Worker', 'A way to run the heavy work in the background so the page does not freeze.'],
    ['Cross-origin isolation', 'A browser safety mode LibreOffice needs. A small helper script switches it on, only on the Word to PDF page.'],
    ['Cache', 'The browser’s storage, where the converter is saved after the first download.'],
    ['PR and merge', 'A “pull request” is a bundle of changes; “merging” it puts the changes on the live site.'],
    ['SEO', 'Search engine optimisation: helping Google understand and list the pages.'],
    ['Lighthouse', 'Google’s free test for speed, accessibility, best practice and SEO, scored out of 100.'],
    ['E2E test', 'An automatic test that opens the real site in a browser, converts files and checks the results.'],
  ], [28, 72]),
];

const doc = new Document({
  creator: 'Shongken', title: 'Shongken PDF: progress report, Phases 0 to 5',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 23, color: INK }, paragraph: { spacing: { line: 300, lineRule: LineRuleType.AUTO } } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 40, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 240 } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 28, bold: true, color: PURPLE }, paragraph: { spacing: { before: 280, after: 120 } } },
    ],
  },
  numbering: {
    config: [
      { reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 440, hanging: 260 } } } }] },
      { reference: 'nums', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 440, hanging: 300 } } } }] },
    ],
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Shongken PDF progress report · page ', PageNumber.CURRENT], color: MUTED, size: 18 })] })] }) },
    children,
  }],
});
writeFileSync('docs/Shongken-PDF-progress-report.docx', await Packer.toBuffer(doc));
console.log('docs/Shongken-PDF-progress-report.docx');
