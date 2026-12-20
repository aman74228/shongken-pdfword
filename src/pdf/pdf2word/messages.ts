// What went wrong, and what to do next, in plain words. One entry per problem.
import { MAX_BYTES, type PdfProblem } from './converter';

const mb = Math.round(MAX_BYTES / 1024 / 1024);

export const MESSAGES: Record<PdfProblem, { title: string; next: string }> = {
  'wrong-type': { title: 'This is not a PDF.', next: 'Choose a file that ends in .pdf. For a Word file, use Word to PDF.' },
  'not-pdf': { title: 'This file has a PDF name, but it is not a PDF inside.', next: 'Open it to see what it is. If it is a document, save or print it as a PDF and try again.' },
  'empty': { title: 'This file is empty.', next: 'It has 0 bytes. Check that it saved properly, then choose it again.' },
  'corrupt': { title: 'This PDF is damaged, so it cannot be read.', next: 'Try opening it in a PDF reader. If it opens, print it to a new PDF and convert that.' },
  'too-large': { title: `This file is over ${mb} MB.`, next: 'Split it into smaller PDFs and convert each one.' },
  'locked': { title: 'This PDF is locked with a password.', next: 'Type the password to convert it. It stays on your device.' },
  'wrong-password': { title: 'That password did not open the file.', next: 'Check it and try again. Passwords are case-sensitive.' },
  'scanned': { title: 'This PDF is a scan, so it has no text to convert.', next: 'Its pages are pictures of paper. Turning pictures into text (OCR) is not available here yet.' },
  'no-text': { title: 'This PDF has no text to convert.', next: 'It may hold only drawings or shapes. Nothing was made.' },
  'unsupported-browser': { title: 'This browser cannot run the converter.', next: 'Use a recent version of Chrome, Edge, Firefox or Safari.' },
  'offline': { title: 'You are offline, so the converter cannot load.', next: 'Connect to the internet and try again.' },
  'out-of-memory': { title: 'This device ran out of memory while converting.', next: 'Close other tabs and apps and try again, or use a computer for this file.' },
  'failed': { title: 'This PDF could not be converted.', next: 'It may use something the converter cannot read. Try printing it to a new PDF and converting that.' },
  'cancelled': { title: 'Cancelled.', next: 'Nothing was saved. Choose Convert to Word to try again.' },
};
