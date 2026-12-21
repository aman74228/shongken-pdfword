/**
 * Upload requirements for exam forms and documents.
 *
 * Rules for this file (see "Photo tool rules" in CLAUDE.md):
 * - Every number comes from the exam body's own notice or website. Never from
 *   memory, blogs, coaching sites or other tools.
 * - Every entry has at least one source with the link, document name, page,
 *   the exact words quoted, the notice year and the date we checked it.
 * - Sizes in kB are copied as the notice writes them. The tool decides how to
 *   land safely inside the range (max counted as 1000 bytes, min as 1024).
 * - If the official source cannot be found, the preset is not added.
 *
 * `tests/photo/specs.test.ts` fails if any entry breaks these rules.
 */

export type UploadKind =
  | 'photo' // photo uploaded with the online form
  | 'signature'
  | 'fingers-thumbs' // left and right hand fingers and thumb impressions
  | 'print-photo'; // a printed photo to paste or carry, not uploaded

export type Unit = 'px' | 'cm' | 'mm' | 'in';
export type Format = 'jpg' | 'png' | 'pdf';

export interface Box {
  width: number;
  height: number;
  unit: Unit;
}

export interface Source {
  url: string;
  /** Document or page title as the body names it. */
  document: string;
  /** Printed page number, with the PDF page when it differs. "Web page" for HTML pages. */
  page: string;
  /** Exact words from the source. Several quotes are joined with " … ". */
  quote: string;
  /** Year of the notice the rule comes from, or 'undated' when the document carries no year. */
  noticeYear: number | 'undated';
  /** ISO date we last read the source. */
  checked: string;
}

export interface PhotoSpec {
  /** Unique id, also used for file names: `${examId}-${upload}`. */
  id: string;
  examId: string;
  examName: string;
  upload: UploadKind;
  /** Short label shown in the tool. */
  label: string;
  /** Exact size, if the source gives one. */
  size?: Box;
  /** Pixel limits, if the source gives them. */
  minPx?: Box;
  maxPx?: Box;
  /** Width ÷ height limits, if the source gives them. */
  aspect?: { min: number; max: number };
  dpi?: number;
  /** File size in kB as written in the notice. Absent for printed photos. */
  kb?: { min: number; max: number };
  formats: Format[];
  background?: 'white' | 'light';
  colour?: 'colour' | 'colour-or-bw';
  /** Share of the image the face (or signature) should cover, in percent. */
  coverage?: { min: number; max: number; of: 'face' | 'signature' };
  /** Name and date printed on the photo. */
  nameDateStrip: boolean;
  /** Other rules in plain English, each one backed by a source quote. */
  rules: string[];
  /** The form also takes a live webcam photo; our file is still needed. */
  liveCapture?: boolean;
  /**
   * `conflict`: the official document contradicts itself. The numbers above are
   * the range that meets every statement, and `notes` explains it.
   */
  status: 'confirmed' | 'conflict';
  notes?: string[];
  /** Shown when the next notice is not out yet. */
  nextNotice?: string;
  sources: Source[];
}

const CHECKED = '2026-12-21';

const NEET_IB = {
  url: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf',
  document: 'Information Bulletin NEET (UG)-2026, National Testing Agency',
  noticeYear: 2026,
  checked: CHECKED,
};
const NEET_NEXT = 'Based on the 2026 notice. We will update when the 2027 notice is out.';

const JEE_IB = {
  url: 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf',
  document: 'Information Bulletin, Joint Entrance Examination (Main) – 2027, National Testing Agency',
  page: 'Page 8 (PDF page 9)',
  noticeYear: 2027,
  checked: CHECKED,
};

const CUET_IB = {
  url: 'https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf',
  document: 'CUET (UG) 2026 Information Bulletin, National Testing Agency',
  page: 'Page 9 (PDF page 10)',
  noticeYear: 2026,
  checked: CHECKED,
};
const CUET_NEXT = 'Based on the 2026 notice. We will update when the 2027 notice is out.';

const GATE_PAGE = {
  url: 'https://gate2027.iitm.ac.in/photograph_and_signature',
  document: 'GATE 2027 “Photograph and Signature” page, IIT Madras (organising institute)',
  page: 'Web page',
  noticeYear: 2027,
  checked: CHECKED,
};

export const photoSpecs: PhotoSpec[] = [
  // ---------------------------------------------------------------- NEET UG
  {
    id: 'neet-ug-photo',
    examId: 'neet-ug',
    examName: 'NEET (UG)',
    upload: 'photo',
    label: 'Photo',
    kb: { min: 10, max: 200 },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour-or-bw',
    coverage: { min: 80, max: 80, of: 'face' },
    nameDateStrip: false,
    rules: [
      'Recent passport size photo, colour or black and white.',
      'Face covers 80% of the photo, ears visible, no mask.',
      'Spectacles only if you wear them every day.',
      'Polaroid and computer-generated photos are not accepted.',
      'Use the same photo you paste on the attendance sheet at the centre.',
    ],
    liveCapture: true,
    status: 'confirmed',
    nextNotice: NEET_NEXT,
    sources: [
      {
        ...NEET_IB,
        page: 'Page 16 (PDF page 21)',
        quote:
          'The recent passport size photograph should be either in colour or black & white with 80% face (without mask) visible including ears against white background. 80% area of the image should be candidate’s face. Photograph should be in JPG/JPEG format (clearly legible) between 10 kb to 200 kb.',
      },
      {
        ...NEET_IB,
        page: 'Page 17 (PDF page 22)',
        quote:
          'Spectacles are allowed only if being used regularly. • Polaroid and Computer-generated photos are not acceptable. … Note: Same Passport size is to be used for uploading with Online Application Form and for pasting on Attendance Sheet at the Examination Centre / Counselling / Admission.',
      },
      {
        ...NEET_IB,
        page: 'Pages 16 and 17 (PDF pages 21 and 22)',
        quote:
          'The candidate will have to upload his/her live photograph at the time of filling of the application form. … should ensure there is a light-colored background with proper lighting, and 80% face visibility (including ears, without a mask).',
      },
    ],
  },
  {
    id: 'neet-ug-signature',
    examId: 'neet-ug',
    examName: 'NEET (UG)',
    upload: 'signature',
    label: 'Signature',
    kb: { min: 10, max: 100 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [],
    status: 'confirmed',
    nextNotice: NEET_NEXT,
    sources: [
      {
        ...NEET_IB,
        page: 'Page 16 (PDF page 21)',
        quote: 'Signature file should be in JPG/JPEG format between 10 kb to 100 kb',
      },
    ],
  },
  {
    id: 'neet-ug-fingers-thumbs',
    examId: 'neet-ug',
    examName: 'NEET (UG)',
    upload: 'fingers-thumbs',
    label: 'Fingers and thumb impressions',
    kb: { min: 50, max: 200 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['Left and right hand fingers and thumb impressions, clear and readable.'],
    status: 'conflict',
    notes: [
      'The bulletin gives two ranges: 10 to 200 kB on page 16 and 50 to 300 kB on page 17.',
      'We aim for 50 to 200 kB, which meets both.',
    ],
    nextNotice: NEET_NEXT,
    sources: [
      {
        ...NEET_IB,
        page: 'Page 16 (PDF page 21)',
        quote:
          'Left and Right Hands Fingers and Thumb impressions in JPG/JPEG format between 10 kb to 200 kb',
      },
      {
        ...NEET_IB,
        page: 'Page 17 (PDF page 22)',
        quote:
          'The candidate should put Left and Right hand Fingers and Thumb impressions. • File size must be between 50 kb to 300 kb. Further, unclear Left and Right hand fingers and thumb Impressions in Online Application Forms will also be rejected.',
      },
    ],
  },
  {
    id: 'neet-ug-postcard-photo',
    examId: 'neet-ug',
    examName: 'NEET (UG)',
    upload: 'print-photo',
    label: 'Postcard size photo (to carry)',
    size: { width: 4, height: 6, unit: 'in' },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    nameDateStrip: false,
    rules: ['Keep 4 to 6 colour postcard size photos (4 × 6 inch) with a white background for the exam centre.'],
    status: 'confirmed',
    nextNotice: NEET_NEXT,
    sources: [
      {
        ...NEET_IB,
        page: 'Page 17 (PDF page 22)',
        quote:
          'Candidates are reminded to keep 6 to 8 passport size and 4 to 6 Post Card size (4”X6”) colour photographs with white background.',
      },
    ],
  },

  // ---------------------------------------------------------------- JEE Main
  {
    id: 'jee-main-photo',
    examId: 'jee-main',
    examName: 'JEE (Main)',
    upload: 'photo',
    label: 'Photo',
    kb: { min: 10, max: 200 },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    coverage: { min: 80, max: 80, of: 'face' },
    nameDateStrip: false,
    rules: ['Recent passport size photo in colour.', 'Face covers 80% of the photo, ears visible, no mask.'],
    liveCapture: true,
    status: 'confirmed',
    sources: [
      {
        ...JEE_IB,
        quote:
          'The candidate will have to upload his/her live photograph at the time of filling of the application form and will also have to upload his/her recent Scanned passport size photograph which should be in colour with 80% face (including ears, without a mask) against white background. • Size of the photograph should be between 10 kB to 200 kB and in JPG/JPEG format (clearly legible).',
      },
    ],
  },
  {
    id: 'jee-main-signature',
    examId: 'jee-main',
    examName: 'JEE (Main)',
    upload: 'signature',
    label: 'Signature',
    kb: { min: 10, max: 100 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [],
    status: 'confirmed',
    sources: [
      {
        ...JEE_IB,
        quote: 'Signature file should be JPG/JPEG format (clearly legible) between 10 kB to 100 kB.',
      },
    ],
  },

  // ---------------------------------------------------------------- CUET UG
  {
    id: 'cuet-ug-photo',
    examId: 'cuet-ug',
    examName: 'CUET (UG)',
    upload: 'photo',
    label: 'Photo',
    kb: { min: 10, max: 200 },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    coverage: { min: 80, max: 80, of: 'face' },
    nameDateStrip: false,
    rules: ['Recent passport size photo in colour.', 'Face covers 80% of the photo, ears visible, no mask.'],
    liveCapture: true,
    status: 'confirmed',
    nextNotice: CUET_NEXT,
    sources: [
      {
        ...CUET_IB,
        quote:
          'The candidate will have to upload his/her live photograph at the time of filling of the application form and will also have to upload his/her recent Scanned passport size photograph which should be in colour with 80% face (including ears, without a mask) against white background. ii) Size of the photograph should be between 10 kb to 200 kb and in JPG/JPEG format (clearly legible).',
      },
    ],
  },
  {
    id: 'cuet-ug-signature',
    examId: 'cuet-ug',
    examName: 'CUET (UG)',
    upload: 'signature',
    label: 'Signature',
    kb: { min: 10, max: 50 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [],
    status: 'confirmed',
    nextNotice: CUET_NEXT,
    sources: [
      {
        ...CUET_IB,
        quote: 'Signature file should be JPG/JPEG format (clearly legible) between 10 kb to 50 kb.',
      },
    ],
  },

  // ---------------------------------------------------------------- GATE
  {
    id: 'gate-photo',
    examId: 'gate',
    examName: 'GATE',
    upload: 'photo',
    label: 'Photo',
    size: { width: 3.5, height: 4.5, unit: 'cm' },
    minPx: { width: 200, height: 260, unit: 'px' },
    maxPx: { width: 530, height: 690, unit: 'px' },
    aspect: { min: 0.66, max: 0.89 },
    kb: { min: 5, max: 600 },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    coverage: { min: 60, max: 70, of: 'face' },
    nameDateStrip: false,
    rules: [
      'Colour passport size photo, 3.5 cm wide and 4.5 cm tall.',
      'Face covers 60 to 70% of the photo, looking straight at the camera.',
      'Plain white background, no other objects or people.',
      'No caps, hats, sunglasses or coloured glasses. Head covering only for religious reasons, with the full face visible.',
    ],
    liveCapture: true,
    status: 'confirmed',
    sources: [
      {
        ...GATE_PAGE,
        quote:
          'Upload a good quality, color photograph of passport size (3.5 cm width × 4.5 cm height) with the face of the candidate covering 60-70% of the photograph. The background of the photograph must be white and not contain any other objects or persons. … Photograph can be in JPEG/JPG format with minimum aspect ratio of 0.66 and maximum aspect ratio of 0.89. After cropping the photograph, the face must cover 60-70% of the image. The maximum pixel resolution is 530 x 690 pixels and the minimum resolution is 200 x 260 pixels. The file size must be minimum of 5 kB and a maximum of 600 kB.',
      },
      {
        url: 'https://gate2027.iitm.ac.in/required_documents',
        document: 'GATE 2027 “Required Documents” page, IIT Madras',
        page: 'Web page',
        noticeYear: 2027,
        checked: CHECKED,
        quote: 'Candidate’s live photo will be captured during registration time.',
      },
    ],
  },
  {
    id: 'gate-signature',
    examId: 'gate',
    examName: 'GATE',
    upload: 'signature',
    label: 'Signature',
    minPx: { width: 250, height: 80, unit: 'px' },
    maxPx: { width: 580, height: 180, unit: 'px' },
    aspect: { min: 2.75, max: 3.75 },
    kb: { min: 3, max: 300 },
    formats: ['jpg'],
    coverage: { min: 70, max: 80, of: 'signature' },
    nameDateStrip: false,
    rules: [
      'Sign in black or dark blue ink only.',
      'The signature fills 70 to 80% of the image.',
      'Full signature, not initials and not all capital letters. No digital signatures.',
    ],
    status: 'confirmed',
    sources: [
      {
        ...GATE_PAGE,
        quote:
          'Upload an image of your signature in JPEG/JPG format of size with an aspect ratio (height: width) of 1 : R, where the value of R can be between 2.75 and 3.75. After cropping to the mentioned size, the area of the signature must cover 70-80% of the image. The signature of the candidate must be in black or dark blue color ink only. The file size must be a minimum of 3 kB and maximum of 300 kB. The maximum pixel resolution is 580 × 180 pixels and the minimum resolution is 250 × 80 pixels. … Signature in ALL CAPITAL … Digital signatures not allowed … Signature with initials not allowed',
      },
    ],
  },

  // ---------------------------------------------------------------- PAN card
  {
    id: 'pan-print-photo',
    examId: 'pan',
    examName: 'PAN card (Protean/NSDL and UTIITSL)',
    upload: 'print-photo',
    label: 'Photo for the paper form',
    size: { width: 3.5, height: 4.5, unit: 'cm' },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'Two recent colour photos, 4.5 cm tall and 3.5 cm wide, with a white background.',
      'Do not staple or clip them to the form.',
    ],
    status: 'confirmed',
    notes: ['Online upload sizes (pixels and kB) are not published on a public page, so there is no upload preset yet.'],
    sources: [
      {
        url: 'https://tinpan.proteantech.in/downloads/pan/download/Form%2093.pdf',
        document: 'Form No. 93 (Application for Allotment of PAN, Indian citizen), instructions, Protean',
        page: 'PDF page 4',
        noticeYear: 2026,
        checked: CHECKED,
        quote:
          'All applicants (including minor, mentally ill, unsound mind) should affix two recent colour photographs with white backgrounds (size 4.5 cm x 3.5 cm) in the space provided on the form. The photographs should not be stapled or clipped to the form.',
      },
      {
        url: 'https://www.pan.utiitsl.com/downloadFile?FileName=Form%2093%20Instructions.pdf',
        document: 'Instructions for filling Form No. 93, UTIITSL',
        page: 'Page 1',
        noticeYear: 2026,
        checked: CHECKED,
        quote:
          'All applicants (including minor, mentally ill, unsound mind) should affix two recent colour photographs with white backgrounds (size 4.5 cm x 3.5 cm) in the space provided on the form.',
      },
    ],
  },

  // ---------------------------------------------------------------- Indian passport
  {
    id: 'indian-passport-photo',
    examId: 'indian-passport',
    examName: 'Indian passport',
    upload: 'photo',
    label: 'Digital photo',
    size: { width: 630, height: 810, unit: 'px' },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    coverage: { min: 80, max: 85, of: 'face' },
    nameDateStrip: false,
    rules: [
      'Colour photo, 630 × 810 pixels, white background.',
      'Head and top of the shoulders; the face fills 80 to 85% of the photo.',
      'Look straight at the camera, eyes open, mouth closed, natural expression.',
      'No shadows, glare or red eye. Take glasses off to avoid reflections.',
      'The photo must not be changed by software beyond crop and size.',
    ],
    status: 'confirmed',
    notes: ['The guideline document carries no date. Passport Seva Kendras take your photo at the counter.'],
    sources: [
      {
        url: 'https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf',
        document: 'Guidelines for ICAO Compliant Photographs for Passport Applications, Passport Seva',
        page: 'Page 1',
        noticeYear: 'undated',
        checked: CHECKED,
        quote:
          'Close up of the head and top of the shoulders such that the face takes up 80-85% of the photograph. The photograph should be in color and dimensions should be 630*810 Pixels. Photos should be unaltered by computer software. Background of the photograph should be White.',
      },
    ],
  },
  {
    id: 'indian-passport-print-photo',
    examId: 'indian-passport',
    examName: 'Indian passport',
    upload: 'print-photo',
    label: 'Photo for the paper form',
    size: { width: 3.5, height: 4.5, unit: 'cm' },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'One colour photo, 4.5 cm tall and 3.5 cm wide, plain white background.',
      'Not for Passport Seva Kendra visits: only for forms submitted at a District Passport Cell, Speed Post centre or Citizen Service Centre.',
      'Computer-printed photos are not accepted: print it at a photo studio or lab.',
    ],
    status: 'confirmed',
    sources: [
      {
        url: 'https://mportal.passportindia.gov.in/pdf/ApplicationformInstructionBooklet-V3.0.pdf',
        document: 'Instructions for Filling of Passport Application Form and Supplementary Form, version 3.0',
        page: 'Page 2',
        noticeYear: 'undated',
        checked: CHECKED,
        quote:
          'Table 1: DOs and DON’Ts concerning Photograph to be submitted at DPC/SPC/CSC … Paste your recent passport size photograph (4.5 cm length x 3.5 cm width) in colour in the box meant for affixing the photograph … Background of the photograph should be plain white … Photograph in computer print will not be accepted',
      },
    ],
  },
];

export function specsForExam(examId: string): PhotoSpec[] {
  return photoSpecs.filter((s) => s.examId === examId);
}

export function specById(id: string): PhotoSpec | undefined {
  return photoSpecs.find((s) => s.id === id);
}
