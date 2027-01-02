// Every FAQ on the PDF tool pages and the homepage, in one place: the pages show them,
// and /questions/ gathers them. Edit the text here.
import { MAX_BYTES as WORD_MAX } from '../pdf/word/inspect';
import { MAX_BYTES as P2W_MAX } from '../pdf/pdf2word/converter';

export interface Faq { q: string; a: string }

const mb = (b: number) => Math.round(b / 1024 / 1024);

export const HOME_FAQS: Faq[] = [
  { q: 'Is it free?', a: 'Yes. There is no sign-up, no watermark and no limit on how many files you make.' },
  { q: 'Are my files uploaded?', a: 'No. Every tool runs inside your browser, so your file is read and changed on your own phone or computer. It is never sent to a server, not even ours.' },
  { q: 'Will my photo be accepted by the exam?', a: 'We match the size in the exam’s notice and link it, but the exam body has the final say.' },
  { q: 'Does Word to PDF keep Hindi and Gujarati?', a: 'Yes. Word to PDF includes fonts for Hindi and Gujarati, and keeps the ₹ sign, bullets, tables, images, headers, footers and page numbers.' },
  { q: 'Does it work on phones?', a: 'Yes, in recent versions of Chrome, Safari, Edge and Firefox. Word to PDF needs about 1 GB of memory, so a very old phone may not manage it. If that happens, you see a message, not a broken file.' },
];

export const PDF_FAQS: Record<string, Faq[]> = {
  'word-to-pdf': [
  { q: 'Is this Word to PDF converter free?', a: 'Yes. There is no sign-up, no watermark and no limit on the number of files.' },
  { q: 'Is my Word file uploaded?', a: 'No. The converter runs in your browser, so your file is read and converted on your own phone or computer. It is never sent to a server.' },
  { q: 'Why does the first conversion take longer?', a: 'The first time, your browser downloads the converter, about 74 MB. It is saved on your device, so later conversions start in a few seconds, even offline.' },
  { q: 'Will my fonts look the same?', a: 'Calibri, Cambria, Arial, Times New Roman and Courier New are matched with fonts of the same size, so lines break in the same places. Hindi and Gujarati fonts are included. If your file uses a font the converter does not have, you are told before you convert, and a similar font is used.' },
  { q: 'Can I convert a Word file that has a password?', a: 'Yes. Type the password when asked. It is used on your device only and is not stored.' },
  { q: 'What is the largest file I can convert?', a: `Up to ${mb(WORD_MAX)} MB per file. Big files take longer and need more memory, so on a phone, files with many large photos may be slow.` },
  ],
  'pdf-to-word': [
  { q: 'Is this PDF to Word converter free?', a: 'Yes. There is no sign-up, no watermark and no limit on the number of files.' },
  { q: 'Is my PDF uploaded?', a: 'No. The converter runs in your browser, so your PDF is read and turned into a Word file on your own phone or computer. It is never sent to a server.' },
  { q: 'Will I be able to edit the Word file?', a: 'Yes. The text comes through as real paragraphs, headings, lists and tables that you can edit, not as pictures of the pages.' },
  { q: 'Can it convert a scanned PDF?', a: 'Not yet. A scanned PDF holds pictures of paper, not text, and turning pictures into text (OCR) is not available here. You are told when a PDF looks scanned.' },
  { q: 'Can I convert a PDF that has a password?', a: 'Yes, if you know the password. Type it when asked. It is used on your device only and is not stored. The converter never tries to break a password.' },
  { q: 'What is the largest file I can convert?', a: `Up to ${mb(P2W_MAX)} MB per file. Long PDFs with many pictures take longer, especially on phones.` },
  ],
  'merge-pdf': [
  { q: 'Is merging PDFs free?', a: 'Yes. There is no sign-up, no watermark and no limit on how many files you join.' },
  { q: 'Are my PDFs uploaded?', a: 'No. The files are joined in your browser, on your own phone or computer. They are never sent to a server.' },
  { q: 'Can I change the order?', a: 'Yes. Use the up and down arrows next to each file, or drag a file to a new place. The files are joined from top to bottom.' },
  { q: 'Does merging lower the quality?', a: 'No. Pages are copied as they are, so text, pictures and fonts stay exactly the same.' },
  { q: 'Can I merge PDFs that have a password?', a: 'Not yet. Open the file with its password in a PDF reader, save a copy without the password, and add that copy.' },
  ],
  'split-pdf': [
  { q: 'Is splitting a PDF free?', a: 'Yes. There is no sign-up, no watermark and no page limit.' },
  { q: 'Is my PDF uploaded?', a: 'No. The pages are taken out in your browser, on your own phone or computer. Your file is never sent to a server.' },
  { q: 'How do I take out only some pages?', a: 'Tap the pages you want, or type them, for example “1-3, 7”. You get one new PDF with just those pages.' },
  { q: 'Can I get every page as its own PDF?', a: 'Yes. Choose “Every page as its own PDF”. You get a zip file with one PDF per page.' },
  { q: 'Can I get each range as a separate file?', a: 'Yes. Type the ranges, such as “1-3, 4-6”, and tick “Each range as a separate PDF”. You get a zip with one PDF per range.' },
  ],
  'organize-pdf': [
  { q: 'Is it free to reorder PDF pages?', a: 'Yes. There is no sign-up and no watermark.' },
  { q: 'Is my PDF uploaded?', a: 'No. Everything happens in your browser, on your own phone or computer. Your file is never sent to a server.' },
  { q: 'How do I move a page?', a: 'Drag it to a new place, or use the arrow buttons under it to move it one place earlier or later. The arrows work with a keyboard too.' },
  { q: 'Can I delete pages as well?', a: 'Yes. Use the bin button under a page to remove it from the new PDF. Your original file is not changed.' },
  { q: 'Can I rotate pages here too?', a: 'Yes. Each page has turn left and turn right buttons.' },
  ],
  'rotate-pdf': [
  { q: 'Is rotating a PDF free?', a: 'Yes. There is no sign-up and no watermark.' },
  { q: 'Is my PDF uploaded?', a: 'No. The pages are turned in your browser, on your own phone or computer. Your file is never sent to a server.' },
  { q: 'Can I rotate just one page?', a: 'Yes. Each page has its own turn left and turn right buttons. Use “All pages” to turn every page at once.' },
  { q: 'Is the rotation permanent?', a: 'Yes. The new PDF opens with the pages turned in every PDF reader. Nothing else on the page changes.' },
  ],
  'jpg-to-pdf': [
  { q: 'Is JPG to PDF free?', a: 'Yes. There is no sign-up, no watermark and no limit on the number of pictures.' },
  { q: 'Are my photos uploaded?', a: 'No. The PDF is made in your browser, on your own phone or computer. Your photos are never sent to a server.' },
  { q: 'Can I put several photos in one PDF?', a: 'Yes. Choose as many as you like. Each photo becomes one page, in the order shown in the list.' },
  { q: 'Does it make my photos blurry?', a: 'No. JPG and PNG pictures go into the PDF as they are, without being squeezed again.' },
  { q: 'Which page size should I choose?', a: '“Same as picture” makes each page the size of its photo. Choose A4 or Letter if you will print it or send it as a document. The photo is fitted inside the page.' },
  { q: 'Does it work with PNG and iPhone photos?', a: 'PNG works everywhere. iPhone HEIC photos work in Safari. In other browsers, save them as JPG first.' },
  ],
  'pdf-to-jpg': [
  { q: 'Is PDF to JPG free?', a: 'Yes. There is no sign-up and no watermark.' },
  { q: 'Is my PDF uploaded?', a: 'No. The pictures are made in your browser, on your own phone or computer. Your file is never sent to a server.' },
  { q: 'Can I convert only some pages?', a: 'Yes. Every page is included at first. Tap a page to leave it out.' },
  { q: 'What do I get when there are many pages?', a: 'One page gives you a single JPG. Several pages come as a zip file with one JPG per page.' },
  { q: 'Which quality should I choose?', a: 'Normal (150 dpi) is sharp on screens and small enough to share. High (300 dpi) is better for printing and makes bigger files.' },
  ],
};
