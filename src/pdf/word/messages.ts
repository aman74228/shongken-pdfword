// What went wrong, and what to do next, in plain words. One entry per problem.
import type { WordProblem } from './inspect';
import type { EngineProblem } from './converter';
import { MAX_BYTES } from './inspect';

export type Problem = WordProblem | EngineProblem | 'lock-unsupported';

const mb = Math.round(MAX_BYTES / 1024 / 1024);

export const MESSAGES: Record<Problem, { title: string; next: string }> = {
  'wrong-type': { title: 'This is not a Word file.', next: 'Choose a file that ends in .docx or .doc. For a PDF, use PDF to Word.' },
  'not-word': { title: 'This file has a Word name, but it is not a Word document inside.', next: 'Open it in Word or Google Docs, save it as .docx, and try again.' },
  'empty': { title: 'This file is empty.', next: 'It has 0 bytes. Check that it saved properly, then choose it again.' },
  'corrupt': { title: 'This file is damaged, so it cannot be read.', next: 'Try opening it in Word. If it opens, save a new copy and convert that.' },
  'old-word-format': { title: 'This is an older Word file.', next: 'Save it as .docx in Word and try again.' },
  'too-large': { title: `This file is over ${mb} MB.`, next: 'The converter has about 1 GB of memory in a browser, and bigger files can run out. In Word, use File, Compress pictures, or split the document, then try again.' },
  'locked': { title: 'This file is locked with a password.', next: 'Type the password to convert it. It stays on your device.' },
  'wrong-password': { title: 'That password did not open the file.', next: 'Check it and try again. Passwords are case-sensitive.' },
  'lock-unsupported': { title: 'This file uses an older kind of password lock that the converter cannot open.', next: 'Open it in Word, remove the password (File, Info, Protect document), save it, and try again.' },
  'unsupported-browser': { title: 'This browser cannot run the converter.', next: 'Use a recent version of Chrome, Edge, Firefox or Safari. In a private window, try a normal one.' },
  'offline': { title: 'You are offline, so the converter cannot download.', next: 'Connect to the internet once. After the converter has downloaded, it also works offline.' },
  'out-of-memory': { title: 'This device ran out of memory while converting.', next: 'Close other tabs and apps and try again, or use a computer for this file.' },
  'stalled': { title: 'The converter stopped responding on this file.', next: 'The file may be damaged. Try opening it in Word and saving a new copy.' },
  'failed': { title: 'This file could not be converted.', next: 'Try opening it in Word and saving a new copy. If that does not help, the file may use something the converter cannot read.' },
  'cancelled': { title: 'Cancelled.', next: 'Nothing was saved. Choose Convert to PDF to try again.' },
};
