// Every photo tool page: URL, search intent, words and the tool preset. One search intent per
// page (rule 16). Numbers come from src/data/photo-specs.ts through the helpers below, so the
// text and the tool can never disagree.
import { photoSpecs, specById, type PhotoSpec } from '../data/photo-specs.ts';
import { planFor, kbRangeText, type CustomSettings } from './engine/plan.ts';

type CustomField = 'width' | 'height' | 'unit' | 'dpi' | 'kbMin' | 'kbMax' | 'format' | 'kind';

export interface ToolPreset {
  exam?: string;
  upload?: PhotoSpec['upload'];
  mode?: 'make' | 'check';
  lockExam?: boolean;
  custom?: Partial<CustomSettings>;
  customFields?: CustomField[];
}

export interface PhotoPage {
  /** Path under the site root, with a trailing slash. */
  path: string;
  /** Short name for menus, breadcrumbs and link lists. */
  name: string;
  pageTitle: string;
  description: string;
  h1: string;
  /** The answer in the first two lines (people are in a hurry). */
  lede: string;
  tool: ToolPreset;
  /** Exams whose requirements table is shown. */
  tableExams?: string[];
  howTitle: string;
  steps: { title: string; text: string }[];
  rejectTitle?: string;
  /** Small label above rejectTitle. Default "Avoid these". */
  rejectEyebrow?: string;
  rejections?: string[];
  /** Where the list comes from, when no requirements table shows it (SAT). */
  rejectSource?: { label: string; url: string; checked: string };
  faqs: { q: string; a: string }[];
  related: string[];
  /** Exam pages sit under the hub in the breadcrumb. */
  parent?: string;
}

// ---------------------------------------------------------------- helpers (numbers from the data)

const S = (id: string) => {
  const s = specById(id);
  if (!s) throw new Error(`No preset ${id}`);
  return s;
};
const kb = (id: string) => kbRangeText(S(id).kb!);
const px = (id: string) => { const p = planFor(S(id)); return `${p.width} × ${p.height} pixels`; };
const ourPx = (id: string) => planFor(S(id)).ourChoice.length > 0;
const year = (id: string) => Math.max(...S(id).sources.map((s) => (typeof s.noticeYear === 'number' ? s.noticeYear : 0)));
const shortDoc = (id: string) => S(id).sources[0].document;

export const EXAM_PAGES: { slug: string; examId: string }[] = [
  { slug: 'neet', examId: 'neet-ug' },
  { slug: 'jee-main', examId: 'jee-main' },
  { slug: 'cuet', examId: 'cuet-ug' },
  { slug: 'gate', examId: 'gate' },
  { slug: 'ssc', examId: 'ssc-cgl' },
  { slug: 'gds', examId: 'india-post-gds' },
  { slug: 'sbi-clerk', examId: 'sbi-clerk' },
  { slug: 'ibps-clerk', examId: 'ibps-clerk' },
  { slug: 'tnpsc-group-4', examId: 'tnpsc-group4' },
  { slug: 'gujarat-ojas', examId: 'gujarat-ojas' },
  { slug: 'gpsc', examId: 'gpsc' },
];
const HUB = 'exam-photo-resizer/';
const examPath = (slug: string) => `${HUB}${slug}/`;

const privacyFaq = {
  q: 'Is my photo uploaded to your website?',
  a: 'No. The photo is resized inside your browser, on your phone or computer. It is never sent to us or anyone else, and we keep nothing after you close the page.',
};
const kbFaq = {
  q: 'Why does a portal say my file is too big when it shows the right size on my phone?',
  a: 'Some portals count 1 KB as 1000 bytes and others as 1024 bytes. A file can pass one way of counting and fail the other. We aim inside both: the top limit is counted as 1000 bytes per KB and the bottom limit as 1024.',
};
const confirmLine = 'Confirm the rules in the official notice before you apply. Shongken is independent and not linked to any exam body or government.';

const commonPhotoRejections = (id: string) => [
  `File size outside ${kb(id)}.`,
  'A background that is not white.',
  'A photo that is not clearly legible, or not in JPG/JPEG format.',
];

// ---------------------------------------------------------------- exam pages

function examSteps(examName: string, uploads: string): { title: string; text: string }[] {
  return [
    { title: 'Pick what to upload', text: `Choose ${uploads}. The size, KB range and file type for ${examName} are already set.` },
    { title: 'Choose your picture', text: 'Use a photo from your gallery or camera, or a scan. JPG, PNG, WebP and HEIC all work.' },
    { title: 'Fit it to the guide', text: 'Drag and zoom until your face sits in the oval, or the signature sits in the box. Turn or straighten it if needed.' },
    { title: 'Make the file', text: 'We save it in the right pixels and inside the KB range, then check every rule we can measure.' },
    { title: 'Download or keep going', text: 'Download the file, or add it to your set and do the next upload. Download them all together as a ZIP.' },
  ];
}

const neet: PhotoPage = {
  path: examPath('neet'),
  parent: HUB,
  name: 'NEET',
  pageTitle: `NEET ${year('neet-ug-photo')} photo size and resizer, free | Shongken`,
  description: `Make your NEET (UG) photo (${kb('neet-ug-photo')}), signature (${kb('neet-ug-signature')}) and fingerprints in the right size, from the ${year('neet-ug-photo')} bulletin. Free, in your browser.`,
  h1: `NEET ${year('neet-ug-photo')} photo size and resizer`,
  lede: `NEET (UG) asks for a JPG photo of ${kb('neet-ug-photo')} with your face covering 80% of it, a signature of ${kb('neet-ug-signature')}, and your fingers and thumb impressions. This tool makes all three in the right size.`,
  tool: { exam: 'neet-ug', lockExam: true },
  tableExams: ['neet-ug'],
  howTitle: 'Make your NEET files in five steps',
  steps: examSteps('NEET (UG)', 'Photo, Signature, Fingerprints or Photo to print'),
  rejectTitle: 'Why NEET photos get rejected',
  rejections: [
    `Face too small: the bulletin asks for the face to cover 80% of the photo, with ears visible.`,
    'A mask, or spectacles you do not wear every day.',
    'A Polaroid or computer-generated photo.',
    'A different photo from the one you paste on the attendance sheet at the centre.',
    `File size outside ${kb('neet-ug-photo')}.`,
  ],
  faqs: [
    { q: 'What is the photo size for NEET?', a: `A JPG file of ${kb('neet-ug-photo')}, in colour or black and white, with a white background and your face covering 80% of the photo. The bulletin gives no pixel size; we make it ${px('neet-ug-photo')}, a passport shape.` },
    { q: 'Is a postcard size photo required for NEET?', a: 'Yes. The bulletin asks you to keep 4 to 6 colour postcard size photos (4 × 6 inch) with a white background, and 6 to 8 passport size photos. Choose “Photo to print” to make the postcard file, then print it at a photo shop.' },
    { q: 'What is the NEET signature size?', a: `A JPG of ${kb('neet-ug-signature')}. The bulletin gives no pixel size; we make it ${px('neet-ug-signature')}.` },
    { q: 'What size should the fingers and thumb impressions file be?', a: 'The bulletin gives two ranges: 10 to 200 KB on page 16 and 50 to 300 KB on page 17. We make it 50 to 200 KB, which meets both.' },
    privacyFaq,
  ],
  related: [examPath('jee-main'), examPath('cuet'), 'signature-resize/', 'check-photo-for-exam/', 'jpg-to-pdf/'],
};

const jee: PhotoPage = {
  path: examPath('jee-main'),
  parent: HUB,
  name: 'JEE Main',
  pageTitle: `JEE Main ${year('jee-main-photo')} photo size and resizer, free | Shongken`,
  description: `JEE Main ${year('jee-main-photo')} photo (${kb('jee-main-photo')}) and signature (${kb('jee-main-signature')}) resizer, set from the official bulletin. Free, works in your browser.`,
  h1: `JEE Main ${year('jee-main-photo')} photo size and resizer`,
  lede: `JEE Main asks for a colour JPG photo of ${kb('jee-main-photo')} with your face covering 80% of it, and a signature of ${kb('jee-main-signature')}. Make both here.`,
  tool: { exam: 'jee-main', lockExam: true },
  tableExams: ['jee-main'],
  howTitle: 'Make your JEE Main files in five steps',
  steps: examSteps('JEE (Main)', 'Photo or Signature'),
  rejectTitle: 'Why JEE Main photos get rejected',
  rejections: [
    'Face too small: it should cover 80% of the photo, with ears visible.',
    'A mask, or a black and white photo: JEE Main asks for colour.',
    ...commonPhotoRejections('jee-main-photo'),
  ],
  faqs: [
    { q: 'What are the JEE Main photo requirements?', a: `A recent colour passport size photo, JPG, ${kb('jee-main-photo')}, white background, face covering 80% of the photo, ears visible and no mask.` },
    { q: 'What is the JEE Main signature size?', a: `A JPG of ${kb('jee-main-signature')}. The bulletin gives no pixel size; we make it ${px('jee-main-signature')}.` },
    { q: 'Does the form also take a live photo?', a: 'Yes, the form also takes a live photo with your camera. You still need to upload the photo file.' },
    kbFaq,
    privacyFaq,
  ],
  related: [examPath('neet'), examPath('gate'), 'signature-resize/', 'check-photo-for-exam/'],
};

const cuet: PhotoPage = {
  path: examPath('cuet'),
  parent: HUB,
  name: 'CUET',
  pageTitle: `CUET ${year('cuet-ug-photo')} photo and signature size, resizer | Shongken`,
  description: `CUET (UG) photo (${kb('cuet-ug-photo')}) and signature (${kb('cuet-ug-signature')}) resizer, set from the ${year('cuet-ug-photo')} bulletin. Free, nothing is uploaded.`,
  h1: `CUET ${year('cuet-ug-photo')} photo and signature size`,
  lede: `CUET (UG) asks for a colour JPG photo of ${kb('cuet-ug-photo')} and a signature of ${kb('cuet-ug-signature')}. The signature limit is lower than for NEET and JEE, so check it carefully.`,
  tool: { exam: 'cuet-ug', lockExam: true },
  tableExams: ['cuet-ug'],
  howTitle: 'Make your CUET files in five steps',
  steps: examSteps('CUET (UG)', 'Photo or Signature'),
  rejectTitle: 'Why CUET uploads get rejected',
  rejections: [
    `A signature over ${S('cuet-ug-signature').kb!.max} KB. Many people reuse a NEET or JEE signature, which may be up to 100 KB.`,
    'Face too small: it should cover 80% of the photo, with ears visible.',
    ...commonPhotoRejections('cuet-ug-photo'),
  ],
  faqs: [
    { q: 'What is the CUET photo size?', a: `A colour JPG of ${kb('cuet-ug-photo')}, white background, face covering 80% of the photo. We make it ${px('cuet-ug-photo')}.` },
    { q: 'What is the CUET signature size?', a: `A JPG of ${kb('cuet-ug-signature')}. We make it ${px('cuet-ug-signature')}.` },
    { q: 'Can I use my NEET signature file for CUET?', a: `Only if it is ${kb('cuet-ug-signature')}. NEET allows up to ${S('neet-ug-signature').kb!.max} KB, so check the size here first with Check my file.` },
    kbFaq,
    privacyFaq,
  ],
  related: [examPath('neet'), examPath('jee-main'), 'check-photo-for-exam/', 'signature-resize/'],
};

const gate: PhotoPage = {
  path: examPath('gate'),
  parent: HUB,
  name: 'GATE',
  pageTitle: `GATE ${year('gate-photo')} photo and signature size, resizer | Shongken`,
  description: `GATE ${year('gate-photo')} photo and signature resizer with the official pixel limits, shape and KB range. Free, in your browser.`,
  h1: `GATE ${year('gate-photo')} photo and signature size`,
  lede: `GATE asks for a colour photo between ${S('gate-photo').minPx!.width} × ${S('gate-photo').minPx!.height} and ${S('gate-photo').maxPx!.width} × ${S('gate-photo').maxPx!.height} pixels, ${kb('gate-photo')}, with the face covering 60 to 70%. The signature has its own pixel and shape limits. This tool meets them all.`,
  tool: { exam: 'gate', lockExam: true },
  tableExams: ['gate'],
  howTitle: 'Make your GATE files in five steps',
  steps: examSteps('GATE', 'Photo or Signature'),
  rejectTitle: 'Why GATE uploads get rejected',
  rejections: [
    'A photo or signature outside the pixel limits, or the wrong shape.',
    'Face covering less than 60% or more than 70% of the photo.',
    'Caps, sunglasses or coloured glasses, or other people or objects in the background.',
    'Initials, all capital letters or a digital signature instead of your full signature.',
  ],
  faqs: [
    { q: 'What is the GATE photo size in pixels?', a: `Between ${S('gate-photo').minPx!.width} × ${S('gate-photo').minPx!.height} and ${S('gate-photo').maxPx!.width} × ${S('gate-photo').maxPx!.height} pixels, ${kb('gate-photo')}. We make it ${px('gate-photo')}, the largest size in the 3.5 × 4.5 cm shape.` },
    { q: 'What is the GATE signature size?', a: `Between ${S('gate-signature').minPx!.width} × ${S('gate-signature').minPx!.height} and ${S('gate-signature').maxPx!.width} × ${S('gate-signature').maxPx!.height} pixels, ${kb('gate-signature')}, with the signature filling 70 to 80% of the image. We make it ${px('gate-signature')}.` },
    { q: 'Which ink should I sign with?', a: 'Black or dark blue ink only, as your full signature. Not initials, not all capital letters and not a digital signature.' },
    kbFaq,
    privacyFaq,
  ],
  related: [examPath('jee-main'), 'passport-size-photo/', 'check-photo-for-exam/', 'signature-resize/'],
};

const ssc: PhotoPage = {
  path: examPath('ssc'),
  parent: HUB,
  name: 'SSC',
  pageTitle: 'SSC signature resizer (CGL), 10 to 20 KB | Shongken',
  description: `Resize your SSC CGL signature to ${kb('ssc-cgl-signature')} JPG. SSC takes your photo live in the form, so there is no photo file to make. Free, in your browser.`,
  h1: 'SSC signature resizer',
  lede: `SSC CGL asks for a scanned signature in JPG of ${kb('ssc-cgl-signature')}. You do not upload a photo: the form takes it live with your camera.`,
  tool: { exam: 'ssc-cgl', lockExam: true },
  tableExams: ['ssc-cgl'],
  howTitle: 'Make your SSC signature in five steps',
  steps: [
    { title: 'Sign on white paper', text: 'Sign clearly with a dark pen. A small or blurred signature is rejected.' },
    { title: 'Take a photo or scan it', text: 'Use your phone camera in good light, or a scanner.' },
    { title: 'Choose the picture here', text: 'We clean up shadows and paper colour and keep the ink dark.' },
    { title: 'Fit it to the box', text: 'Drag and zoom until the whole signature sits inside the dashed box.' },
    { title: 'Make and download', text: `We save it as a JPG of ${kb('ssc-cgl-signature')} and check it.` },
  ],
  rejectTitle: 'Why SSC signatures get rejected',
  rejections: [
    'A blurred or very small (“miniature”) signature.',
    `File size outside ${kb('ssc-cgl-signature')}.`,
    'A signature file that is not JPEG/JPG.',
  ],
  faqs: [
    { q: 'What is the SSC signature size?', a: `A JPG of ${kb('ssc-cgl-signature')}. The CGL 2025 notice says “about 6.0 cm (width) x 2.0 cm (height)” on pages 14 and 37, and “about 4.0 cm (Width) x 2.0 cm (Height)” on page 57. We use 6.0 × 2.0 cm because it appears twice.` },
    { q: 'Do I need to upload a photo for SSC?', a: 'No. Page 13 of the CGL 2025 notice says you do not need a photo you already have: the application takes your photo with your camera while you fill it in.' },
    { q: 'Is this for SSC CHSL, GD and MTS too?', a: 'This page uses the SSC CGL 2025 notice. We have not yet checked the CHSL, GD and MTS notices, so confirm the size in your exam’s notice.' },
    kbFaq,
    privacyFaq,
  ],
  related: [examPath('gds'), 'signature-resize/', 'check-photo-for-exam/', 'resize-image-to-20kb/'],
};

const gds: PhotoPage = {
  path: examPath('gds'),
  parent: HUB,
  name: 'India Post GDS',
  pageTitle: 'GDS photo and signature size: 50 KB and 20 KB resizer | Shongken',
  description: 'India Post GDS photo (up to 50 KB) and signature (up to 20 KB) resizer, from the official GDS portal. Free, nothing is uploaded.',
  h1: 'GDS photo and signature size',
  lede: `The India Post GDS portal asks for a JPG photo ${kb('india-post-gds-photo')} and a JPG signature ${kb('india-post-gds-signature')}. It gives no pixel size. Make both here.`,
  tool: { exam: 'india-post-gds', lockExam: true },
  tableExams: ['india-post-gds'],
  howTitle: 'Make your GDS files in five steps',
  steps: examSteps('India Post GDS', 'Photo or Signature'),
  rejectTitle: 'Why GDS uploads get rejected',
  rejections: [
    `A photo over ${S('india-post-gds-photo').kb!.max} KB or a signature over ${S('india-post-gds-signature').kb!.max} KB.`,
    'A file that is not JPG or JPEG.',
    'An old photo: the portal asks for your latest photo.',
  ],
  faqs: [
    { q: 'What is the GDS photo size?', a: `A JPG or JPEG ${kb('india-post-gds-photo')}, as the GDS portal’s registration instructions say. The portal gives no pixel size; we make it ${px('india-post-gds-photo')}.` },
    { q: 'What is the GDS signature size?', a: `A JPG or JPEG ${kb('india-post-gds-signature')}. We make it ${px('india-post-gds-signature')}.` },
    { q: 'Other websites say 30 to 100 KB. Which is right?', a: 'The official GDS portal says the photo must not exceed 50 KB and the signature must not exceed 20 KB. We follow the portal.' },
    kbFaq,
    privacyFaq,
  ],
  related: [examPath('ssc'), 'resize-image-to-20kb/', 'resize-image-to-50kb/', 'check-photo-for-exam/'],
};

function bankPage(slug: string, examId: string, short: string, extraFaq: { q: string; a: string }): PhotoPage {
  const p = `${examId}-photo`, sg = `${examId}-signature`, th = `${examId}-left-thumb`, dc = `${examId}-declaration`;
  return {
    path: examPath(slug),
    parent: HUB,
    name: short,
    pageTitle: `${short} ${year(p)} photo, signature and thumb size | Shongken`,
    description: `${short} photo (${px(p)}, ${kb(p)}), signature (${px(sg)}, ${kb(sg)}), thumb and declaration sizes. Free.`,
    h1: `${short} photo and signature size`,
    lede: `${short} asks for four files: a photo of ${px(p)} (${kb(p)}), a signature of ${px(sg)} (${kb(sg)}), a left thumb impression and a hand-written declaration. Make all four here.`,
    tool: { exam: examId, lockExam: true },
    tableExams: [examId],
    howTitle: `Make your ${short} files in five steps`,
    steps: examSteps(short, 'Photo, Signature, Left thumb or Declaration'),
    rejectTitle: `Why ${short} uploads get rejected`,
    rejections: [
      'A signature or declaration in CAPITAL LETTERS.',
      'A declaration written by someone else, or not in English.',
      'Caps, hats or dark glasses in the photo.',
      `A photo over ${S(p).kb!.max} KB or a signature over ${S(sg).kb!.max} KB.`,
      'A signature that does not match the one you sign at the exam.',
    ],
    faqs: [
      { q: `What is the ${short} photo size?`, a: `${px(p)} (preferred) and ${kb(p)}, a colour passport style photo with a light, preferably white, background.` },
      { q: `What is the ${short} signature size?`, a: `${px(sg)} (preferred) and ${kb(sg)}, signed in black ink on white paper, not in capital letters.` },
      { q: 'What size are the left thumb and the declaration?', a: `Left thumb impression: ${px(th)} at 200 DPI, ${kb(th)}. Hand-written declaration: ${px(dc)} at 200 DPI, ${kb(dc)}.` },
      extraFaq,
      privacyFaq,
    ],
    related: [examPath(slug === 'sbi-clerk' ? 'ibps-clerk' : 'sbi-clerk'), 'signature-resize/', 'check-photo-for-exam/', 'photo-and-signature-resize/'],
  };
}

const sbi = bankPage('sbi-clerk', 'sbi-clerk', 'SBI Clerk', {
  q: 'What do I write in the SBI declaration?',
  a: '“I, ______ (Name of the candidate), Date of Birth ______, hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required. The signature, photograph and left thumb impression is of mine.” Write it in your own hand, in English, not in capital letters.',
});
const ibps = bankPage('ibps-clerk', 'ibps-clerk', 'IBPS Clerk', {
  q: 'What do I write in the IBPS declaration?',
  a: '“I, _______ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required.” It is shorter than the SBI text. Write it in your own hand, in English, not in capital letters.',
});

// ---------------------------------------------------------------- hub, passport, PAN

const hub: PhotoPage = {
  path: HUB,
  name: 'Exam photo resizer',
  pageTitle: 'Exam photo resizer: photo and signature for every exam | Shongken',
  description: 'Resize your photo and signature for NEET, JEE Main, CUET, GATE, SSC, India Post GDS, SBI and IBPS Clerk. Sizes from each official notice. Free.',
  h1: 'Exam photo resizer',
  lede: 'Pick your exam and we set the size, KB range and file type from its official notice. Your photo never leaves your device.',
  tool: { exam: 'neet-ug' },
  howTitle: 'Make any exam upload in five steps',
  steps: examSteps('your exam', 'your exam, then Photo or Signature'),
  faqs: [
    { q: 'Where do your sizes come from?', a: 'Only from each exam body’s own notice, bulletin or website. Every preset shows the document, page, the exact words and the date we checked it, under “Details and sources”.' },
    { q: 'My exam is not listed. What can I do?', a: 'Choose “Custom size” and type the width, height and KB range from your notice. We add exams only after reading their official notice.' },
    { q: 'Will my photo be accepted?', a: 'No one can promise that. We check the size, pixels, file type and DPI. Things like your face and background you check yourself, and you should confirm the rules in the official notice.' },
    { q: 'Can you make my photo background white?', a: 'Yes, for exam photos. Turn on “Make the background white” in the editor. It runs on your device and downloads about 4 MB the first time. Only the background changes, never your face. We do not offer it for the Indian passport, because its guideline says photos must not be altered by software.' },
    privacyFaq,
  ],
  related: ['passport-size-photo/', 'signature-resize/', 'check-photo-for-exam/', 'resize-image-in-kb/'],
};

const passport: PhotoPage = {
  path: 'passport-size-photo/',
  name: 'Passport size photo',
  pageTitle: 'Passport size photo maker: 3.5 × 4.5 cm, free | Shongken',
  description: 'Make a passport size photo: 3.5 × 4.5 cm for printing, or 630 × 810 pixels for the Indian passport online form. White background. Free, in your browser.',
  h1: 'Passport size photo maker',
  lede: `A passport size photo in India is 3.5 cm wide and 4.5 cm tall, on a plain white background. For the passport’s online form, the photo is ${px('indian-passport-photo')}. Make either one here.`,
  tool: { exam: 'indian-passport', lockExam: true },
  tableExams: ['indian-passport'],
  howTitle: 'Make a passport size photo in five steps',
  steps: [
    { title: 'Pick digital or print', text: `Choose “Photo” for the online form (${px('indian-passport-photo')}) or “Photo to print” for a paper form, printed at 3.5 × 4.5 cm.` },
    { title: 'Take a clear photo', text: 'Stand in front of a plain white wall, face the camera, eyes open, mouth closed. No shadows and no glasses glare.' },
    { title: 'Fit your face to the oval', text: 'Head and top of the shoulders. The face should fill about 80 to 85% of the photo.' },
    { title: 'Make the file', text: 'We crop and size it. We do not change your face.' },
    { title: 'Download, or print at a studio', text: 'The passport instructions say computer-printed photos are not accepted. For the paper photo, make a 4 × 6 inch sheet of 6 photos and print it at a photo lab.' },
  ],
  rejectTitle: 'Why passport photos get rejected',
  rejections: [
    'A background that is not plain white.',
    'Shadows, glare or red eye; glasses with reflections.',
    'A photo edited beyond crop and size.',
    'A computer-printed photo for the paper form.',
  ],
  faqs: [
    { q: 'What is the passport size photo size in cm?', a: '3.5 cm wide and 4.5 cm tall, in colour, with a plain white background, as the Indian passport application instructions say.' },
    { q: 'What is the passport photo size in pixels?', a: `${px('indian-passport-photo')} for the Indian passport’s online photo, as the guideline for ICAO compliant photographs says.` },
    { q: 'Do I need a photo when I visit a Passport Seva Kendra?', a: 'No. Passport Seva Kendras take your photo at the counter. The printed photo is for forms you submit at a District Passport Cell, Speed Post centre or Citizen Service Centre.' },
    { q: 'Can I print the photo at home?', a: 'The passport instructions say photos printed on a computer are not accepted. Download the file and print it at a photo studio or lab.' },
    privacyFaq,
  ],
  related: ['pan-card-photo-resize/', HUB, 'check-photo-for-exam/', 'jpg-to-pdf/'],
};

const pan: PhotoPage = {
  path: 'pan-card-photo-resize/',
  name: 'PAN card photo',
  pageTitle: 'PAN card photo size and resizer: 3.5 × 4.5 cm | Shongken',
  description: 'PAN card photo for the paper form: 3.5 × 4.5 cm, colour, white background, from the official form. Make it free in your browser.',
  h1: 'PAN card photo size and resizer',
  lede: 'The PAN application form asks for two recent colour photos, 3.5 cm wide and 4.5 cm tall, on a white background. Make the photo here. The online upload limits are not on a public page, so see the note below.',
  tool: { exam: 'pan', lockExam: true },
  tableExams: ['pan'],
  howTitle: 'Make your PAN photo in five steps',
  steps: [
    { title: 'Take a clear photo', text: 'Stand in front of a plain white wall and face the camera.' },
    { title: 'Choose it here', text: 'JPG, PNG, WebP and HEIC all work.' },
    { title: 'Fit your face to the oval', text: 'Head and shoulders, centred.' },
    { title: 'Make the file', text: 'We size it to print at 3.5 × 4.5 cm at 300 DPI.' },
    { title: 'Print two copies', text: 'Make a 4 × 6 inch sheet of 6 photos and print it at a photo lab. Do not staple or clip the photos to the form.' },
  ],
  rejectTitle: 'Why PAN photos get rejected',
  rejections: ['A background that is not white.', 'A photo stapled or clipped to the form.', 'An old photo: the form asks for recent photos.'],
  faqs: [
    { q: 'What is the PAN card photo size?', a: '3.5 cm wide and 4.5 cm tall, in colour, with a white background. The form asks for two copies.' },
    { q: 'What size should the photo be for the NSDL (Protean) or UTIITSL online form?', a: 'The pixel and KB limits for online upload are shown only inside the application form, not on a public page. When you see them, choose “Custom size” on the Exam photo resizer and type them in.' },
    { q: 'Can I use a passport size photo for PAN?', a: 'The size is the same, 3.5 × 4.5 cm, and both need a white background.' },
    privacyFaq,
  ],
  related: ['passport-size-photo/', 'resize-image-in-kb/', 'signature-resize/', HUB],
};

const ukMin = (() => { const m = S('uk-visa-photo').minPx!; return `${m.width} × ${m.height} pixels`; })();
const ukVisa: PhotoPage = {
  path: 'uk-visa-photo/',
  name: 'UK visa photo',
  pageTitle: 'UK visa photo size: pixels, KB and rules | Shongken',
  description: `UK visa digital photo: at least ${ukMin}, ${kb('uk-visa-photo')}, JPG, light background. Size yours free in your browser.`,
  h1: 'UK visa photo size and resizer',
  lede: `For a UK visa application, the digital photo must be at least ${ukMin}, ${kb('uk-visa-photo')}, as a JPG. We make it ${px('uk-visa-photo')}.`,
  tool: { exam: 'uk-visa', lockExam: true },
  tableExams: ['uk-visa'],
  howTitle: 'Make your UK visa photo in five steps',
  steps: [
    { title: 'Ask someone to take it', text: 'The UK guidance says another person taking the photo lowers the chance of rejection. Use a plain light-coloured wall and even light.' },
    { title: 'Choose it here', text: 'JPG, PNG, WebP and HEIC all work. Use a new photo, not the one in your passport.' },
    { title: 'Fit your head and shoulders', text: 'Your whole head and the top of your shoulders only, facing the camera.' },
    { title: 'Make the file', text: 'We crop and size it. We do not add filters, flip it or change the background, because the guidance says the photo must not be altered.' },
    { title: 'Upload it to your application', text: 'Check the photo on the application screen before you continue.' },
  ],
  rejectTitle: 'Why UK visa photos get rejected',
  rejections: [
    `Smaller than ${ukMin}, or a file size outside ${kb('uk-visa-photo')}.`,
    'A filter, editing, or a mirrored or flipped photo.',
    'A background that is not plain and light, or shadows on your face or behind you.',
    'The same photo as in your passport, or a photo of a photo.',
  ],
  faqs: [
    { q: 'What size is a UK visa photo in pixels?', a: `At least ${ukMin}, upright. The guidance sets no exact size, so we make it ${px('uk-visa-photo')}, in the same shape as the minimum.` },
    { q: 'What file size does a UK visa photo need?', a: `The file must be ${kb('uk-visa-photo')}, as a JPG or JPEG. The guidance writes the top limit as 6MB.` },
    { q: 'Can I make the background white here?', a: 'Not on this page. The UK guidance says the photo must not be altered by software, so we only crop and size it. Take the photo against a plain light-coloured wall instead.' },
    { q: 'Can I wear glasses?', a: 'Only if you have to. They cannot be sunglasses or tinted, and your eyes must be clear, with no glare, reflection or shadow.' },
    { q: 'Is the UK passport photo the same?', a: 'This page is for visa and permission applications only. UK passport photos have their own rules on GOV.UK.' },
    privacyFaq,
  ],
  related: ['passport-size-photo/', 'check-photo-for-exam/', 'resize-image-in-kb/', 'jpg-to-pdf/'],
};

// ---------------------------------------------------------------- Phase 4: TNPSC, OJAS, US visa, SAT

const tnStrip = (() => { const s = S('tnpsc-group4-photo'); const h = s.size!.height; const strip = Math.round(h * s.stripShare!); return { strip, face: h - strip }; })();
const tnpsc: PhotoPage = {
  path: examPath('tnpsc-group-4'),
  parent: HUB,
  name: 'TNPSC Group 4',
  pageTitle: `TNPSC Group 4 photo with name and date: ${px('tnpsc-group4-photo')} | Shongken`,
  description: `TNPSC Group 4 photo (${px('tnpsc-group4-photo')}, ${kb('tnpsc-group4-photo')}) with your name and date, and signature (${px('tnpsc-group4-signature')}). Free.`,
  h1: 'TNPSC Group 4 photo and signature size',
  lede: `TNPSC Group 4 asks for a photo of ${px('tnpsc-group4-photo')} (${kb('tnpsc-group4-photo')}) with your name and the photo date printed at the bottom, and a signature of ${px('tnpsc-group4-signature')} (${kb('tnpsc-group4-signature')}). Make both here.`,
  tool: { exam: 'tnpsc-group4', lockExam: true },
  tableExams: ['tnpsc-group4'],
  howTitle: 'Make your TNPSC Group 4 files in five steps',
  steps: [
    { title: 'Get a studio photo', text: 'The notice asks for a colour photo taken in a photo studio on or after 06.10.2026, with a white background. Ask the studio for the digital file, or scan the print at 200 DPI.' },
    { title: 'Choose Photo and add it', text: 'JPG, PNG, WebP and HEIC all work.' },
    { title: 'Fit your face above the line', text: `The notice splits the photo: ${tnStrip.face} pixels for you and ${tnStrip.strip} pixels for your name and the photo date. Keep both ears and part of your neck in view.` },
    { title: 'Type your name and the photo date', text: 'If your studio print already has them, untick the box instead. We save it as Photograph.jpg, as the notice asks.' },
    { title: 'Then the signature', text: 'Sign inside a 6.0 × 2.0 cm box on white paper with a blue or black pen, scan it, choose Signature and crop to the box. We save it as Signature.jpg.' },
  ],
  rejectTitle: 'Why TNPSC Group 4 uploads get rejected',
  rejections: [
    'No name and photo date at the bottom of the photo, or a photo taken before the notification date.',
    'A phone photo, selfie, photocopy, or a photo from a family function or tourist place.',
    `A photo outside ${kb('tnpsc-group4-photo')} or a signature outside ${kb('tnpsc-group4-signature')}.`,
    'An unclear photo or signature, or the whole sheet of paper scanned instead of the cropped part.',
  ],
  faqs: [
    { q: 'What is the TNPSC Group 4 photo size?', a: `${px('tnpsc-group4-photo')} (3.5 × 4.5 cm), ${kb('tnpsc-group4-photo')}, JPG at 200 DPI, saved as Photograph.jpg. The bottom ${tnStrip.strip} pixels hold your name and the date of photography.` },
    { q: 'What is the TNPSC Group 4 signature size?', a: `${px('tnpsc-group4-signature')} (6.0 × 2.0 cm), ${kb('tnpsc-group4-signature')}, JPG at 200 DPI, saved as Signature.jpg.` },
    { q: 'Which date goes on the photo?', a: 'The date the photo was taken. The notice says it must be on or after the date of notification, 06.10.2026.' },
    { q: 'Other TNPSC pages say 165 × 125 pixels and 30–40 KB. Which is right?', a: 'Those numbers are from TNPSC’s Departmental Examinations notice, which is for government staff. The Group 4 notice, No. 11/2026, says 130 × 170 pixels and 20–50 KB. We follow the Group 4 notice.' },
    { q: 'Can I use a selfie?', a: 'No. The notice says photos taken on mobile phones and selfies should not be uploaded, and asks for a studio photo. This tool sizes the studio photo; it does not replace it.' },
    privacyFaq,
  ],
  related: [examPath('ssc'), 'signature-resize/', 'resize-image-to-50kb/', 'check-photo-for-exam/'],
};

const cm = (id: string) => { const b = S(id).size!; return `${b.width} cm wide and ${b.height} cm tall`; };
const ojas: PhotoPage = {
  path: examPath('gujarat-ojas'),
  parent: HUB,
  name: 'Gujarat OJAS',
  pageTitle: `OJAS photo and signature size: ${kb('gujarat-ojas-photo')} | Shongken`,
  description: `Gujarat OJAS photo (${cm('gujarat-ojas-photo')}) and signature (${cm('gujarat-ojas-signature')}), both ${kb('gujarat-ojas-photo')}, JPG. Resize them free in your browser.`,
  h1: 'Gujarat OJAS photo and signature size',
  lede: `OJAS asks for a JPG photo ${cm('gujarat-ojas-photo')} and a signature ${cm('gujarat-ojas-signature')}, each ${kb('gujarat-ojas-photo')}. That is a narrow range, so we aim inside it for you.`,
  tool: { exam: 'gujarat-ojas', lockExam: true },
  tableExams: ['gujarat-ojas'],
  howTitle: 'Make your OJAS files in five steps',
  steps: examSteps('Gujarat OJAS', 'Photo or Signature'),
  rejectTitle: 'Why OJAS uploads get rejected',
  rejections: [
    `A file under ${S('gujarat-ojas-photo').kb!.min} KB or over ${S('gujarat-ojas-photo').kb!.max} KB.`,
    'A file that is not JPG.',
    'A signature not signed in black or blue on white paper.',
  ],
  faqs: [
    { q: 'What is the OJAS photo size?', a: `${cm('gujarat-ojas-photo')}, JPG, ${kb('gujarat-ojas-photo')}. The page gives no pixels; we make it ${px('gujarat-ojas-photo')}, which prints at that size at 300 DPI.` },
    { q: 'What is the OJAS signature size?', a: `${cm('gujarat-ojas-signature')}, JPG, ${kb('gujarat-ojas-signature')}. We make it ${px('gujarat-ojas-signature')}.` },
    { q: 'Why is 10 to 15 KB hard to hit?', a: 'The range is only 5 KB wide. Most apps overshoot or undershoot. We try JPG qualities until the file lands inside it, and make the picture slightly smaller only if we must.' },
    { q: 'Does GPSC use the same sizes?', a: `The same centimetres, but GPSC’s own guide says ${kb('gpsc-photo')} with no minimum. GPSC runs on a separate system, so use the GPSC page for GPSC posts.` },
    privacyFaq,
  ],
  related: [examPath('gpsc'), examPath('tnpsc-group-4'), 'signature-resize/', 'check-photo-for-exam/'],
};

const gpsc: PhotoPage = {
  path: examPath('gpsc'),
  parent: HUB,
  name: 'GPSC',
  pageTitle: `GPSC photo and signature size: ${kb('gpsc-photo')} | Shongken`,
  description: `GPSC (GPSC-OJAS) photo ${cm('gpsc-photo')} and signature ${cm('gpsc-signature')}, each ${kb('gpsc-photo')}. Resize them free in your browser.`,
  h1: 'GPSC photo and signature size',
  lede: `GPSC’s application guide asks for a photo ${cm('gpsc-photo')} and a signature ${cm('gpsc-signature')}, each ${kb('gpsc-photo')}. Make both here.`,
  tool: { exam: 'gpsc', lockExam: true },
  tableExams: ['gpsc'],
  howTitle: 'Make your GPSC files in five steps',
  steps: examSteps('GPSC', 'Photo or Signature'),
  rejectTitle: 'Why GPSC uploads get rejected',
  rejections: [
    `A photo or signature over ${S('gpsc-photo').kb!.max} KB.`,
    'A photo or signature in the wrong shape: the photo is upright, the signature wide.',
    'Rules in your post’s advertisement that differ from the general guide.',
  ],
  faqs: [
    { q: 'What is the GPSC photo size?', a: `${cm('gpsc-photo')}, ${kb('gpsc-photo')}, as the GPSC-OJAS “how to apply” guide says. It gives no pixels; we make it ${px('gpsc-photo')} and make it smaller only if needed to fit.` },
    { q: 'What is the GPSC signature size?', a: `${cm('gpsc-signature')}, ${kb('gpsc-signature')}. We make it ${px('gpsc-signature')}.` },
    { q: 'The guide says the file “must be 15 KB”. Exactly 15?', a: 'It gives no minimum, so we read it as up to 15 KB. A file of exactly 15 KB is very hard to make, and no portal we know checks for an exact size. If your advertisement says otherwise, use Custom size.' },
    { q: 'Is GPSC the same as Gujarat OJAS?', a: `The centimetres are the same. OJAS asks for ${kb('gujarat-ojas-photo')}; GPSC’s guide says ${kb('gpsc-photo')}. They run on separate systems.` },
    privacyFaq,
  ],
  related: [examPath('gujarat-ojas'), examPath('tnpsc-group-4'), 'signature-resize/', 'check-photo-for-exam/'],
};

const usRange = (() => { const s = S('us-visa-photo'); return `${s.minPx!.width} × ${s.minPx!.height} to ${s.maxPx!.width} × ${s.maxPx!.height} pixels`; })();
const usVisa: PhotoPage = {
  path: 'us-visa-photo/',
  name: 'US visa photo',
  pageTitle: `US visa photo size: ${px('us-visa-photo')}, up to ${S('us-visa-photo').kb!.max} KB | Shongken`,
  description: `US visa digital photo: square, ${usRange}, JPEG, ${kb('us-visa-photo')}. Make yours free in your browser.`,
  h1: 'US visa photo size and resizer',
  lede: `A US visa photo is square, ${usRange}, a colour JPEG of ${kb('us-visa-photo')}. We make it ${px('us-visa-photo')}.`,
  tool: { exam: 'us-visa', lockExam: true },
  tableExams: ['us-visa'],
  howTitle: 'Make your US visa photo in five steps',
  steps: [
    { title: 'Take a new photo', text: 'Within the last 6 months, against a plain white or off-white wall. Take your glasses off. No headphones.' },
    { title: 'Choose it here', text: 'JPG, PNG, WebP and HEIC all work.' },
    { title: 'Fit your head to the oval', text: 'Chin to the top of your head should be 50% to 69% of the photo’s height. Face the camera, both eyes open, neutral expression.' },
    { title: 'Make the file', text: 'We crop it square and size it. We do not change the background or your face.' },
    { title: 'Upload it to your DS-160', text: 'The embassy or consulate decides whether it accepts the photo.' },
  ],
  rejectTitle: 'Why US visa photos get rejected',
  rejections: [
    'Glasses, headphones or a hands-free device.',
    'A head too small or too large: it must be 50% to 69% of the height.',
    'A photo older than 6 months, or a background that is not white or off-white.',
    `A file over ${S('us-visa-photo').kb!.max} kB, not square, or squeezed so hard that the compression is over ${S('us-visa-photo').compressionMax}:1.`,
  ],
  faqs: [
    { q: 'What size is a US visa photo in pixels?', a: `Square, ${usRange}. We make it ${px('us-visa-photo')}.` },
    { q: 'What is the file size limit?', a: `${S('us-visa-photo').kb!.max} kB or less, as a JPEG. The State Department also says compression should be ${S('us-visa-photo').compressionMax}:1 or less, so a very small file can fail too. Our choice is at least ${planFor(S('us-visa-photo')).kb!.min} KB, so the picture is not squeezed that hard.` },
    { q: 'Can I wear glasses?', a: 'No, except in rare medical cases where they cannot be removed.' },
    { q: 'Does the State Department have its own photo tool?', a: 'Yes, a free photo cropping tool on travel.state.gov. You can use either one.' },
    { q: 'Can you make the background white?', a: 'Not on this page. For visa photos we only crop and size. Take the photo against a plain white or off-white wall.' },
    privacyFaq,
  ],
  related: ['uk-visa-photo/', 'sat-photo-requirements/', 'passport-size-photo/', 'check-photo-for-exam/'],
};

const sat: PhotoPage = {
  path: 'sat-photo-requirements/',
  name: 'SAT photo',
  pageTitle: 'SAT photo requirements: checklist before you upload | Shongken',
  description: 'SAT photo requirements in plain words: file types, what must show, and what gets a photo refused. Crop yours free in your browser.',
  h1: 'SAT photo requirements',
  lede: 'College Board sets no pixel or KB size for the SAT photo. It must be a JPG, GIF or PNG, and you can crop it on their site. What matters is what the photo shows, so check the list below before you upload.',
  tool: { custom: { width: undefined, height: undefined, kind: 'photo', format: 'jpg', unit: 'px' }, customFields: [] },
  howTitle: 'Get your SAT photo ready in five steps',
  steps: [
    { title: 'Take a clear photo', text: 'Only you in the picture, facing the camera, head and shoulders in view, in focus, no shadows.' },
    { title: 'Choose it here', text: 'JPG, PNG, WebP and HEIC all work. Photos from iPhones (HEIC) become JPG.' },
    { title: 'Crop to head and shoulders', text: 'Keep your whole face, both eyes and your hair in view. Religious head coverings are fine.' },
    { title: 'Make the file', text: 'We save a JPG. There is no size limit to meet.' },
    { title: 'Upload it while you register', text: 'Check it against the list below. A “successful upload” message does not mean it meets the rules.' },
  ],
  rejectEyebrow: 'Check before you upload',
  rejectTitle: 'SAT photo checklist',
  rejections: [
    'You are the only person in the photo.',
    'You face the camera, with your head and shoulders in view.',
    'Your whole face, both eyes and your hair are visible. Religious head coverings are okay.',
    'The photo is in focus, with no shadows. Black and white is okay.',
    'The file is .jpg, .gif or .png.',
  ],
  rejectSource: { label: 'SAT Photo Requirements, College Board', url: 'https://satsuite.collegeboard.org/sat/registration/online-registration/photo-requirements', checked: '22 Dec 2026' },
  faqs: [
    { q: 'What size should my SAT photo be?', a: 'College Board gives no pixel or KB size. It asks for a .jpg, .gif or .png file, and lets you crop and move the photo after you upload it.' },
    { q: 'What happens if my photo does not meet the rules?', a: 'College Board says you won’t be allowed to test. A message that your upload worked does not mean the photo meets the rules.' },
    { q: 'Can I wear a head covering?', a: 'Religious head coverings are okay, as long as your face is fully visible.' },
    { q: 'Can the photo be black and white?', a: 'Yes, College Board says black-and-white photos are acceptable.' },
    privacyFaq,
  ],
  related: ['us-visa-photo/', 'passport-size-photo/', 'check-photo-for-exam/', 'resize-image-in-kb/'],
};

// ---------------------------------------------------------------- KB pages, signature, photo + signature, check

const kbSteps = (n?: number) => [
  { title: 'Choose your picture', text: 'From your gallery, camera or a scan. JPG, PNG, WebP and HEIC all work.' },
  { title: n ? `Check the limit: ${n} KB` : 'Type the KB limit', text: n ? `Max KB is set to ${n}. Add a Min KB if your form has one.` : 'Type the Max KB from your form, and the Min KB if it has one.' },
  { title: 'Crop if you want', text: 'Drag and zoom. Your picture keeps its shape unless you set a width and height under More settings.' },
  { title: 'Make the file', text: 'We lower the JPG quality step by step until it fits. If that is not enough, we make the picture smaller and tell you.' },
  { title: 'Download', text: 'The file name says the limit, so you can find it later.' },
];
const kbFaqs = (n?: number) => [
  { q: n ? `How do I resize a photo to ${n} KB?` : 'How do I resize a photo in KB?', a: `Choose your photo, ${n ? `keep Max KB at ${n}` : 'type the Max KB'} and choose Make file. We find the best JPG quality that fits, and download it.` },
  { q: 'Will my photo lose quality?', a: 'A smaller file always holds less detail. We keep the highest JPG quality that fits, and shrink the pixels only if quality alone is not enough. We tell you when we do.' },
  { q: n && n >= 50 ? `Can I make a small photo bigger, up to ${n} KB?` : 'Can I make a small file bigger to meet a minimum?', a: 'Yes. Open More settings and set Min KB. If your file is below it, we add empty space inside the file to reach the minimum. The picture itself does not change.' },
  kbFaq,
  privacyFaq,
];

function kbPage(n: number, also: string): PhotoPage {
  return {
    path: `resize-image-to-${n}kb/`,
    name: `Resize image to ${n} KB`,
    pageTitle: `Resize image to ${n}KB online, free JPG | Shongken`,
    description: `Resize a photo or image to ${n} KB or less as a JPG, in your browser. ${also} Free, nothing is uploaded.`,
    h1: `Resize image to ${n} KB`,
    lede: `Choose a photo and we make it a JPG of ${n} KB or less, keeping its shape. Need a minimum too? Set it under More settings.`,
    tool: { custom: { kbMax: n, width: undefined, height: undefined, kind: 'photo', format: 'jpg', unit: 'px' }, customFields: ['kbMax', 'kind'] },
    howTitle: `Resize to ${n} KB in five steps`,
    steps: kbSteps(n),
    faqs: kbFaqs(n),
    related: ['resize-image-in-kb/', ...[20, 50, 100].filter((x) => x !== n).map((x) => `resize-image-to-${x}kb/`), HUB],
  };
}

const kbAny: PhotoPage = {
  path: 'resize-image-in-kb/',
  name: 'Resize image in KB',
  pageTitle: 'Photo resize in KB: set any KB size, free online | Shongken',
  description: 'Resize a photo to any KB size you need, with a minimum and maximum, as a JPG or PNG. Works in your browser; nothing is uploaded.',
  h1: 'Photo resize in KB',
  lede: 'Type the KB limit your form gives and choose a photo. We make a file inside that limit and check it, keeping your picture’s shape unless you set a size.',
  tool: { custom: { kbMax: 50, width: undefined, height: undefined, kind: 'photo', format: 'jpg', unit: 'px' }, customFields: ['kbMax', 'kbMin', 'kind'] },
  howTitle: 'Resize a photo in KB in five steps',
  steps: kbSteps(),
  faqs: kbFaqs(),
  related: ['resize-image-to-20kb/', 'resize-image-to-50kb/', 'resize-image-to-100kb/', HUB, 'check-photo-for-exam/'],
};

const signature: PhotoPage = {
  path: 'signature-resize/',
  name: 'Signature resize',
  pageTitle: 'Signature resize in KB: 140 × 60 pixels, 10 to 20 KB | Shongken',
  description: 'Resize your signature in KB and pixels, for example 140 × 60 pixels and 10 to 20 KB. Cleans up shadows and paper colour. Free, in your browser.',
  h1: 'Signature resize',
  lede: 'Sign on white paper, take a photo and choose it here. We clean up the paper, crop to your signature and save it in the size you need: 140 × 60 pixels and 10 to 20 KB is set to start.',
  tool: { custom: { width: 140, height: 60, unit: 'px', dpi: 200, kbMin: 10, kbMax: 20, kind: 'signature', format: 'jpg' }, customFields: ['width', 'height', 'kbMin', 'kbMax'] },
  howTitle: 'Resize your signature in five steps',
  steps: [
    { title: 'Sign on white paper', text: 'Use a black or dark blue pen. Sign the way you will sign at the exam, not in capital letters.' },
    { title: 'Take a photo of it', text: 'Use good light. A shadow is fine; we clean it up.' },
    { title: 'Set the size', text: 'Type the pixels and KB from your form, or pick your exam in the list to use its preset.' },
    { title: 'Fit it to the box', text: 'Drag and zoom until the whole signature sits inside the dashed box.' },
    { title: 'Make and download', text: 'We save it inside the KB range and check every rule we can measure.' },
  ],
  rejectTitle: 'Why signatures get rejected',
  rejections: ['Blurred or very small signatures.', 'Signing in CAPITAL LETTERS where a form does not allow it.', 'Grey paper or shadows that hide the ink.', 'A file outside the KB range.'],
  faqs: [
    { q: 'What is the 140 × 60 pixels signature size used for?', a: `SBI Clerk and IBPS Clerk give 140 × 60 pixels as their preferred signature size, with a file of ${kb('sbi-clerk-signature')}. Other exams use other sizes; pick your exam from the list.` },
    { q: 'How do I remove the shadow and grey paper?', a: 'Keep “Clean up” on. It turns the paper white and keeps the ink dark. Lower “Clean-up strength” if thin lines fade.' },
    { q: 'Can I sign on my phone screen instead?', a: 'The notices we have checked ask you to sign on white paper with a pen. Sign on paper and take a photo of it.' },
    kbFaq,
    privacyFaq,
  ],
  related: ['photo-and-signature-resize/', examPath('sbi-clerk'), examPath('ssc'), 'check-photo-for-exam/'],
};

const photoSig: PhotoPage = {
  path: 'photo-and-signature-resize/',
  name: 'Photo and signature resize',
  pageTitle: 'Photo and signature resize online, for exam forms | Shongken',
  description: 'Resize your photo and signature for an exam form in one go, then download both as a ZIP. Sizes from each exam’s official notice. Free.',
  h1: 'Photo and signature resize',
  lede: 'Pick your exam, make the photo, then the signature, and download both together as a ZIP. The sizes come from your exam’s official notice.',
  tool: { exam: 'neet-ug' },
  howTitle: 'Make your photo and signature in six steps',
  steps: [
    { title: 'Pick your exam', text: 'The photo and signature sizes are set from its notice. Not listed? Choose Custom size.' },
    { title: 'Make the photo', text: 'Choose your photo, fit your face to the oval and choose Make file.' },
    { title: 'Add it to your set', text: 'Choose “Add to my set”.' },
    { title: 'Make the signature', text: 'Under Your files, choose “Signature” next to “Next for”, pick a photo of your signature and fit it to the box.' },
    { title: 'Add it too', text: 'Both files now sit under Your files for that exam.' },
    { title: 'Download as ZIP', text: 'One ZIP with both files, named for your exam.' },
  ],
  faqs: [
    { q: 'Can I join my photo and signature into one image?', a: 'Not with this tool. The exams here ask for the photo and the signature as two separate files, so we make two files.' },
    { q: 'What sizes do most exams ask for?', a: `It differs a lot. For example NEET: photo ${kb('neet-ug-photo')} and signature ${kb('neet-ug-signature')}. SBI Clerk: photo ${kb('sbi-clerk-photo')} and signature ${kb('sbi-clerk-signature')}. Always use your own exam’s preset.` },
    { q: 'Can I do several exams at once?', a: 'Yes. Your files are grouped by exam, and each exam has its own ZIP.' },
    kbFaq,
    privacyFaq,
  ],
  related: [HUB, 'signature-resize/', 'passport-size-photo/', 'check-photo-for-exam/'],
};

const check: PhotoPage = {
  path: 'check-photo-for-exam/',
  name: 'Check photo for exam',
  pageTitle: 'Check exam photo size: KB, pixels, type and DPI | Shongken',
  description: 'Check if your photo or signature file meets your exam’s rules: KB size, pixels, shape, file type and DPI. Plain-English results. Free.',
  h1: 'Check exam photo size',
  lede: 'Pick your exam and choose the file you made. We read its KB size, pixels, shape, type and DPI, and tell you in plain words what passes and what to fix.',
  tool: { exam: 'neet-ug', mode: 'check' },
  howTitle: 'Check a file in four steps',
  steps: [
    { title: 'Pick your exam and upload', text: 'For example NEET, then Photo.' },
    { title: 'Choose the file you made', text: 'The exact file you plan to upload.' },
    { title: 'Read the results', text: 'Each rule shows pass, fail or check, with the numbers. For example “Too big: 64 KB. Must be 20 to 50 KB.”' },
    { title: 'Fix it in one tap', text: 'If something fails, choose “Fix this file”. We open it in Make my file with the same exam.' },
  ],
  faqs: [
    { q: 'What does the check look at?', a: 'File type, file size in KB, pixel size, shape and DPI, where your exam’s notice sets them. Your face, background and ink you check yourself; we list what to look for.' },
    { q: 'What does “Borderline” mean?', a: 'The file is inside the range one way of counting KB (1000 bytes) but outside the other (1024 bytes). Some portals may reject it. Fix this file makes one that passes both.' },
    { q: 'Does a pass mean the portal will accept my file?', a: 'No one can promise that. A pass means the file meets the measurable rules from the notice. Confirm the rules in the official notice before you apply.' },
    privacyFaq,
  ],
  related: [HUB, 'resize-image-in-kb/', 'signature-resize/', 'passport-size-photo/'],
};

export const PHOTO_PAGES: PhotoPage[] = [
  hub, neet, jee, cuet, gate, ssc, gds, sbi, ibps, tnpsc, ojas, gpsc,
  passport, pan, ukVisa, usVisa, sat, kbAny, kbPage(20, 'Good for signatures and bank exam photos.'), kbPage(50, 'Good for most exam photos.'), kbPage(100, 'Good for NEET and JEE signatures and larger photos.'),
  signature, photoSig, check,
];

export const pageByPath = (path: string) => PHOTO_PAGES.find((p) => p.path === path);


export { confirmLine, examPath, HUB, photoSpecs };

/** Share picture name under public/og/ (made by scripts/make-photo-og.mjs). */
export const ogName = (path: string) => 'photo-' + (path.replace(/\/$/, '').replace(/\//g, '-') || 'home');
