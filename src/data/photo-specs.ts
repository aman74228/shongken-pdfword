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
  | 'left-thumb' // one left thumb impression on paper
  | 'declaration' // a hand-written declaration on paper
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
  /**
   * The notice calls the pixel size (and DPI) "preferred", not required (SBI, IBPS).
   * We still make that size, but Check my file warns instead of failing.
   */
  sizePreferred?: boolean;
  /** Pixel limits, if the source gives them. */
  minPx?: Box;
  maxPx?: Box;
  /** Width ÷ height limits, if the source gives them. */
  aspect?: { min: number; max: number };
  dpi?: number;
  /**
   * File size in kB as written in the notice. Absent for printed photos.
   * `min` is absent when the notice gives only a limit ("not exceeding 50kb").
   */
  kb?: { min?: number; max: number };
  formats: Format[];
  background?: 'white' | 'light';
  colour?: 'colour' | 'colour-or-bw';
  /** Share of the image the face (or signature) should cover, in percent. */
  coverage?: { min: number; max: number; of: 'face' | 'signature' };
  /** Name and date printed on the photo. */
  nameDateStrip: boolean;
  /** Share of the photo's height the name and date strip takes, when the notice sets it (TNPSC: 55 of 170 pixels). */
  stripShare?: number;
  /** File name the notice asks for ("Photograph.jpg"). */
  fileName?: string;
  /** Largest compression ratio the notice allows (US visa: 20:1). Sets a smallest file size. */
  compressionMax?: number;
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

const TNPSC_G4 = {
  url: 'https://www.tnpsc.gov.in/Document/english/group_english.pdf',
  document: 'TNPSC Notification No. 11/2026, Combined Civil Services Examination-IV (Group-IV Services), dated 06.10.2026',
  noticeYear: 2026,
  checked: '2026-12-22',
};
const TNPSC_NOTES = [
  'The notice gives both centimetres and pixels, and they do not match at 200 DPI (3.5 cm at 200 DPI is about 276 pixels, not 130). We make the pixel size the notice writes and mark the file 200 DPI.',
  'TNPSC’s Departmental Examinations notice (December 2026) asks for 125 × 165 pixels and 30–40 kb. That notice is for government staff, not Group 4. We follow the Group 4 notice, 11/2026.',
];
const OJAS_PAGE = {
  url: 'https://ojas.gujarat.gov.in/jobupload.aspx',
  document: 'OJAS “Important Instructions for Uploading Photo and Signature” (Upload Photo/Signature page), Government of Gujarat',
  page: 'Web page',
  noticeYear: 'undated' as const,
  checked: '2026-12-22',
};
const GPSC_GUIDE = {
  url: 'https://gpsc-ojas.gujarat.gov.in/Images/HowToApply.pdf',
  document: 'GPSC-OJAS “Instructions and process for how to apply”, Gujarat Public Service Commission',
  page: 'Page 11 of 21',
  noticeYear: 'undated' as const,
  checked: '2026-12-22',
};
const GPSC_NOTES = [
  'The guide says the file size “must be 15 KB” and gives no minimum. We read it as up to 15 KB.',
  'The guide carries no date; its screenshots show a 2017-18 advertisement. Check the advertisement for your post too.',
  'The guide names no file type. We make a JPG, the type the OJAS upload page asks for.',
];
const US_DIGITAL = {
  url: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html',
  document: 'Digital Image Requirements, U.S. Department of State (travel.state.gov)',
  page: 'Web page',
  noticeYear: 'undated' as const,
  checked: '2026-12-22',
};
const US_PHOTOS = {
  url: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos.html',
  document: 'Photo Requirements, U.S. Department of State (travel.state.gov)',
  page: 'Web page',
  noticeYear: 'undated' as const,
  checked: '2026-12-22',
};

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

// The PDF is linked from SBI's careers page (Junior Associates 2026). Its direct link carries a
// session query string, so we link the careers page and name the file.
const SBI_GUIDE = {
  url: 'https://sbi.co.in/web/careers',
  document: 'SBI Careers, Junior Associates 2026: “photo_upload_guide.pdf” (Annexure-II, Guidelines for scanning and Upload of Photograph, Signature, Left Hand Thumb Impression and Hand-written Declaration)',
  noticeYear: 2026,
  checked: CHECKED,
};
const SBI_NEXT = 'Based on the 2026 notice. We will update when the next SBI Junior Associates notice is out.';

const IBPS_NOTICE = {
  url: 'https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf',
  document: 'IBPS Notification CRP CSA-XVI (Customer Service Associates, vacancies of 2027-28), Annexure IV',
  noticeYear: 2026,
  checked: CHECKED,
};
const IBPS_NEXT = 'Based on the 2026 notice (CRP CSA-XVI). We will update when the next IBPS Clerk notice is out.';

const SSC_CGL = {
  url: 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/CGLE_2025%20Notice_Approved%20final_09062025.pdf',
  document: 'Combined Graduate Level Examination, 2025, Staff Selection Commission notice',
  noticeYear: 2025,
  checked: CHECKED,
};

const GDS_PAGE = {
  url: 'https://indiapostgdsonline.gov.in/',
  document: 'India Post GDS Online Engagement, “Registration Instructions”',
  page: 'Web page, items 14 and 15',
  noticeYear: 'undated' as const,
  checked: CHECKED,
  quote: '14 & 15. Candidate needs to upload his/her latest photo and signature in jpg/jpeg format with the following specifications. Photo: size – not exceeding 50kb Signature: size – not exceeding 20kb',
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
  // ---------------------------------------------------------------- SBI Clerk (Junior Associates)
  {
    id: 'sbi-clerk-photo',
    examId: 'sbi-clerk',
    examName: 'SBI Clerk (Junior Associates)',
    upload: 'photo',
    label: 'Photo',
    size: { width: 200, height: 230, unit: 'px' },
    sizePreferred: true,
    kb: { min: 20, max: 50 },
    formats: ['jpg'],
    background: 'light',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'Recent passport style photo in colour.',
      'Light-coloured, preferably white, background.',
      'Look straight at the camera with a relaxed face.',
      'No caps, hats or dark glasses. Religious headwear is fine if it does not cover your face.',
      'If you wear glasses, no reflections: your eyes must be clearly seen.',
      'Keep about 8 prints of the same photo for later stages.',
    ],
    liveCapture: true,
    status: 'confirmed',
    nextNotice: SBI_NEXT,
    sources: [{
      ...SBI_GUIDE, page: 'Page 1',
      quote: 'Photograph must be a recent passport style colour picture. … taken against a light-coloured, preferably white, background. … Caps, hats and dark glasses are not acceptable. Religious headwear is allowed but it must not cover your face. … Dimensions 200 x 230 pixels (preferred) … Size of file should be between 20 kb–50 kb … candidates will also be required to capture and upload their live photograph either by using webcam or mobile phone.',
    }],
  },
  {
    id: 'sbi-clerk-signature',
    examId: 'sbi-clerk',
    examName: 'SBI Clerk (Junior Associates)',
    upload: 'signature',
    label: 'Signature',
    size: { width: 140, height: 60, unit: 'px' },
    sizePreferred: true,
    kb: { min: 10, max: 20 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Sign on white paper with a black ink pen.',
      'Do not sign in CAPITAL LETTERS.',
      'Your signature at the exam must match this one.',
    ],
    status: 'confirmed',
    nextNotice: SBI_NEXT,
    sources: [{
      ...SBI_GUIDE, page: 'Page 2',
      quote: 'The applicant has to sign on white paper with Black Ink pen. … Dimensions 140 x 60 pixels (preferred) … Size of file should be between 10 kb – 20 kb … Signature/ Hand-written declaration in CAPITAL LETTERS shall NOT be accepted.',
    }],
  },
  {
    id: 'sbi-clerk-left-thumb',
    examId: 'sbi-clerk',
    examName: 'SBI Clerk (Junior Associates)',
    upload: 'left-thumb',
    label: 'Left thumb impression',
    size: { width: 240, height: 240, unit: 'px' },
    sizePreferred: true,
    dpi: 200,
    kb: { min: 20, max: 50 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Put your left thumb impression on white paper with black or blue ink.',
      'No left thumb? Use your right thumb. The notice lists what to do if both are missing.',
      'Scan at 200 DPI or more.',
    ],
    status: 'confirmed',
    nextNotice: SBI_NEXT,
    sources: [{
      ...SBI_GUIDE, page: 'Page 2',
      quote: 'The applicant has to put his left thumb impression on a white paper with black or blue ink. … File type: jpg / jpeg … Dimensions: 240 x 240 pixels in 200 DPI (Preferred for required quality) i.e. 3 cm x 3 cm (Width x Height). … File Size: 20 kb – 50 kb',
    }],
  },
  {
    id: 'sbi-clerk-declaration',
    examId: 'sbi-clerk',
    examName: 'SBI Clerk (Junior Associates)',
    upload: 'declaration',
    label: 'Hand-written declaration',
    size: { width: 800, height: 400, unit: 'px' },
    sizePreferred: true,
    dpi: 200,
    kb: { min: 50, max: 100 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Write it yourself in English on white paper with black ink.',
      'Do not write in CAPITAL LETTERS.',
      'Copy this text: “I, ______ (Name of the candidate), Date of Birth ______, hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required. The signature, photograph and left thumb impression is of mine.”',
    ],
    status: 'confirmed',
    nextNotice: SBI_NEXT,
    sources: [{
      ...SBI_GUIDE, page: 'Page 2',
      quote: 'The applicant has to write the declaration in English clearly on a white paper with black ink. … File type: jpg / jpeg … Dimensions: 800 x 400 pixels in 200 DPI (Preferred for required quality) i.e. 10cm x 5 cm (Width x Height) … File size: 50 kb- 100 kb',
    }, {
      ...SBI_GUIDE, page: 'Page 1',
      quote: 'The text for the hand-written declaration is as follows: “I,______(Name of the candidate), Date of Birth ______, hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required. The signature, photograph and left thumb impression is of mine”.',
    }],
  },
  // ---------------------------------------------------------------- IBPS Clerk (CSA)
  {
    id: 'ibps-clerk-photo',
    examId: 'ibps-clerk',
    examName: 'IBPS Clerk (CSA)',
    upload: 'photo',
    label: 'Photo',
    size: { width: 200, height: 230, unit: 'px' },
    sizePreferred: true,
    kb: { min: 20, max: 50 },
    formats: ['jpg'],
    background: 'light',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'Recent passport style photo in colour.',
      'Light-coloured, preferably white, background.',
      'Look straight at the camera with a relaxed face.',
      'No caps, hats or dark glasses. Religious headwear is fine if it does not cover your face.',
      'If you wear glasses, no reflections: your eyes must be clearly seen.',
      'Small photos are rejected: it must be clearly visible.',
    ],
    liveCapture: true,
    status: 'confirmed',
    nextNotice: IBPS_NEXT,
    sources: [{
      ...IBPS_NOTICE, page: 'Page 52 (PDF page 55)',
      quote: 'Photograph must be a recent passport style colour picture. … taken against a light-coloured, preferably white, background. … Caps, hats and dark glasses are not acceptable. Religious headwear is allowed but it must not cover your face. … Dimensions 200 x 230 pixels (preferred). … Size of file should be between 20kb–50 kb. … candidates will also be required to capture and upload their live photograph either by using webcam or mobile phone.',
    }],
  },
  {
    id: 'ibps-clerk-signature',
    examId: 'ibps-clerk',
    examName: 'IBPS Clerk (CSA)',
    upload: 'signature',
    label: 'Signature',
    size: { width: 140, height: 60, unit: 'px' },
    sizePreferred: true,
    kb: { min: 10, max: 20 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Sign on white paper with a black ink pen.',
      'Do not sign in CAPITAL LETTERS.',
      'Your signature at the exam must match this one.',
    ],
    status: 'confirmed',
    nextNotice: IBPS_NEXT,
    sources: [{
      ...IBPS_NOTICE, page: 'Page 53 (PDF page 56)',
      quote: 'The applicant has to sign on white paper with Black Ink pen. … Dimensions 140 x 60 pixels (preferred) … Size of file should be between 10kb – 20kb … Signature (Not in CAPITAL LETTERS) uploaded should be of appropriate size and clearly visible.',
    }],
  },
  {
    id: 'ibps-clerk-left-thumb',
    examId: 'ibps-clerk',
    examName: 'IBPS Clerk (CSA)',
    upload: 'left-thumb',
    label: 'Left thumb impression',
    size: { width: 240, height: 240, unit: 'px' },
    sizePreferred: true,
    dpi: 200,
    kb: { min: 20, max: 50 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Put your left thumb impression on white paper with black or blue ink.',
      'No left thumb? Use your right thumb. The notice lists what to do if both are missing.',
      'Scan at 200 DPI or more.',
    ],
    status: 'confirmed',
    nextNotice: IBPS_NEXT,
    sources: [{
      ...IBPS_NOTICE, page: 'Page 53 (PDF page 56)',
      quote: 'The applicant has to put his left thumb impression on a white paper with black or blue ink. … File type: jpg / jpeg … Dimensions: 240 x 240 pixels in 200 DPI (Preferred for required quality) i.e 3 cm * 3 cm (Width * Height) … File Size: 20 KB – 50 KB',
    }],
  },
  {
    id: 'ibps-clerk-declaration',
    examId: 'ibps-clerk',
    examName: 'IBPS Clerk (CSA)',
    upload: 'declaration',
    label: 'Hand-written declaration',
    size: { width: 800, height: 400, unit: 'px' },
    sizePreferred: true,
    dpi: 200,
    kb: { min: 50, max: 100 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Write it yourself in English on white paper with black ink.',
      'Do not write in CAPITAL LETTERS.',
      'Copy this text: “I, _______ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required.”',
    ],
    status: 'confirmed',
    nextNotice: IBPS_NEXT,
    sources: [{
      ...IBPS_NOTICE, page: 'Page 53 (PDF page 56)',
      quote: 'The applicant has to write the declaration in English only clearly on a white paper with black ink. … File type: jpg / jpeg … Dimensions: 800 x 400 pixels in 200 DPI (Preferred for required quality) i.e. 10 cm * 5 cm (Width * Height) … File Size: 50 KB – 100 KB',
    }, {
      ...IBPS_NOTICE, page: 'Page 54 (PDF page 57)',
      quote: 'The text should NOT BE IN CAPITAL LETTERS. … The text for the hand written declaration is as follows – “I, _______ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required.”',
    }],
  },
  // ---------------------------------------------------------------- SSC CGL
  {
    id: 'ssc-cgl-signature',
    examId: 'ssc-cgl',
    examName: 'SSC CGL',
    upload: 'signature',
    label: 'Signature',
    size: { width: 6, height: 2, unit: 'cm' },
    kb: { min: 10, max: 20 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [
      'Blurred or very small signatures are rejected.',
    ],
    status: 'conflict',
    notes: [
      'The notice gives two signature sizes: “about 6.0 cm (width) x 2.0 cm (height)” on pages 14 and 37, and “about 4.0 cm (Width) x 2.0 cm (Height)” on page 57.',
      'We use 6.0 × 2.0 cm because it appears twice. Both say “about”, and the 10 to 20 KB limit is the same in all three places.',
      'There is no photo file for SSC CGL: the form takes your photo live with your camera.',
    ],
    nextNotice: 'Based on the 2025 notice. We will update when we have checked the 2026 notice.',
    sources: [
      {
        ...SSC_CGL, page: 'Page 14',
        quote: '9.6 Candidates are required to upload the scanned signature in JPEG/JPG format (10 to 20 KB). Image dimension of the signature should be about 6.0 cm (width) x 2.0 cm (height). Applications with inappropriate photographs or blurred/miniature signatures, not meeting the above requirements, will be rejected summarily.',
      },
      {
        ...SSC_CGL, page: 'Page 57 (Annexure-IV)',
        quote: 'b. The scanned signature in JPEG/JPG format (10 to 20 KB). The image dimension of signature should be about 4.0 cm (Width) x 2.0 cm (Height). The applications with blurred signature will be rejected summarily.',
      },
      {
        ...SSC_CGL, page: 'Page 13',
        quote: '9.4 For applying, the candidate is not required to have a pre-existing photograph of himself/ herself. The application module has been designed to capture a photograph of the candidate filling up the application form.',
      },
    ],
  },

  // ---------------------------------------------------------------- India Post GDS
  {
    id: 'india-post-gds-photo',
    examId: 'india-post-gds',
    examName: 'India Post GDS',
    upload: 'photo',
    label: 'Photo',
    kb: { max: 50 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['A recent photo.'],
    status: 'confirmed',
    notes: ['The portal gives only a top limit (50 KB), with no minimum and no pixel size.'],
    sources: [GDS_PAGE],
  },
  {
    id: 'india-post-gds-signature',
    examId: 'india-post-gds',
    examName: 'India Post GDS',
    upload: 'signature',
    label: 'Signature',
    kb: { max: 20 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: [],
    status: 'confirmed',
    notes: ['The portal gives only a top limit (20 KB), with no minimum and no pixel size.'],
    sources: [GDS_PAGE],
  },
  // ---------------------------------------------------------------- UK visa
  {
    id: 'uk-visa-photo',
    examId: 'uk-visa',
    examName: 'UK visa',
    upload: 'photo',
    label: 'Digital photo',
    minPx: { width: 600, height: 750, unit: 'px' },
    kb: { min: 50, max: 6000 },
    formats: ['jpg'],
    background: 'light',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'Colour photo, at least 600 pixels wide and 750 pixels tall, upright (portrait).',
      'At least 50 KB and no more than 6 MB, JPG or JPEG.',
      'Plain light-coloured background, in clear contrast to you. Whole head and the top of your shoulders only.',
      'Face the camera, eyes open, mouth closed, plain expression. No shadows, no red eye.',
      'Not mirrored or flipped, and not changed by software or filters. Not the photo from your passport.',
    ],
    status: 'confirmed',
    notes: ['The UK page writes the top limit as 6MB. We count it as 6,000 KB.'],
    sources: [
      {
        url: 'https://www.gov.uk/guidance/how-to-take-a-photo-for-a-visa-application-or-permission',
        document: 'Take a photo of your face for a visa application or permission, GOV.UK (UK Visas and Immigration)',
        page: 'Web page',
        noticeYear: 2026,
        checked: '2026-12-22',
        quote:
          'Your photo must not be altered by computer software or through other means (for example, by adding a filter). … Your photo must be: at least 600 pixels wide and 750 pixels tall at least 50KB and no more than 6MB a jpg or jpeg file vertically orientated Your photo must not be mirrored or flipped. … be taken against a plain light-coloured background be in clear contrast to the background not have ‘red eye’ show your whole head and the top of your shoulders only … be the same photo of you that is in your passport or identity card',
      },
    ],
  },
  // ---------------------------------------------------------------- TNPSC Group 4
  {
    id: 'tnpsc-group4-photo',
    examId: 'tnpsc-group4',
    examName: 'TNPSC Group 4',
    upload: 'photo',
    label: 'Photo with name and date',
    size: { width: 130, height: 170, unit: 'px' },
    dpi: 200,
    kb: { min: 20, max: 50 },
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    nameDateStrip: true,
    stripShare: 55 / 170,
    fileName: 'Photograph.jpg',
    rules: [
      'Colour photo, 3.5 cm wide and 4.5 cm tall (130 × 170 pixels), white background, saved as Photograph.jpg.',
      'Your name and the date the photo was taken are printed at the bottom: the photo part is 115 pixels tall and the name and date 55 pixels.',
      'Taken on or after the date of the notification, 06.10.2026, in a photo studio. Front view, both ears and part of the neck visible.',
      'The notice says not to upload phone photos, selfies, photocopies, or photos from family functions or tourist places.',
      '20 KB to 50 KB, 200 DPI.',
    ],
    status: 'conflict',
    notes: TNPSC_NOTES,
    sources: [
      {
        ...TNPSC_G4,
        page: 'Pages 23 and 24 of 85',
        quote:
          'During One Time Registration, the candidates should keep ready the scanned image of their photograph, taken within the last 3 months of size 20 KB – 50 KB and saved as “Photograph.jpg” and signature of size 10 KB – 20 KB and saved as ‘Signature.jpg’. Both photograph and signature, of 200 DPI resolution … The photograph should be in colour, of passport size, against a white background and taken in a photo studio. The candidate should be photographed in frontal view showing both ears and part of the neck. The candidate should ensure that the name of the candidate and the date of photography (i.e., on or after the date of notification) are printed at the bottom of the photograph. … visible in the photograph of height 4.5 cm (170 pixels) and width 3.5 cm (130 pixels). Of the total height of the photograph, the image of the candidate shall be 3.0 cm (115 pixels) and the candidate‘s name and date of photography shall be 1.5 cm (55 pixels) … Photographs taken using cellular phones, selfies, photocopies (Xerox) of photographs, photographs taken during family functions, at tourist places, or against a backdrop of plants or buildings should not be uploaded.',
      },
    ],
  },
  {
    id: 'tnpsc-group4-signature',
    examId: 'tnpsc-group4',
    examName: 'TNPSC Group 4',
    upload: 'signature',
    label: 'Signature',
    size: { width: 230, height: 75, unit: 'px' },
    dpi: 200,
    kb: { min: 10, max: 20 },
    formats: ['jpg'],
    nameDateStrip: false,
    fileName: 'Signature.jpg',
    rules: [
      'Draw a 6.0 × 2.0 cm box on white paper and sign inside it with a blue or black ink pen.',
      'Scan at 200 DPI and crop to the box only: 230 × 75 pixels, 10 KB to 20 KB, saved as Signature.jpg.',
    ],
    status: 'conflict',
    notes: [TNPSC_NOTES[0].replace('3.5 cm at 200 DPI is about 276 pixels, not 130', '6.0 cm at 200 DPI is about 472 pixels, not 230')],
    sources: [
      {
        ...TNPSC_G4,
        page: 'Page 24 of 85',
        quote:
          'Before uploading of signature, the candidate shall draw a box of dimension 6.0 x 2.0 cm (230 pixels x 75 pixels) on white paper and sign within the box, using a blue or black ink pen. The paper should then be scanned to obtain a resolution of 200 DPI. The image should then be cropped to show only the box with the signature, of size 10 KB –20KB, and saved as “Signature.jpg” and uploaded.',
      },
    ],
  },
  // ---------------------------------------------------------------- Gujarat OJAS
  {
    id: 'gujarat-ojas-photo',
    examId: 'gujarat-ojas',
    examName: 'Gujarat OJAS',
    upload: 'photo',
    label: 'Photo',
    size: { width: 3.6, height: 5, unit: 'cm' },
    kb: { min: 10, max: 15 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['Photo 5 cm tall and 3.6 cm wide, JPG.', 'At least 10 KB and no more than 15 KB.'],
    status: 'confirmed',
    notes: ['The page gives no pixel size or DPI. Each post’s advertisement can add its own rules: check it too.'],
    sources: [
      {
        ...OJAS_PAGE,
        quote:
          '(i) Scan the photo and upload it in JPG format. (ii) Size of photo should be 5 cm. in length and 3.6 cm. width. (iii) The size of the photograph and signature should not be less than 10 KB and should not exceed 15 KB.',
      },
    ],
  },
  {
    id: 'gujarat-ojas-signature',
    examId: 'gujarat-ojas',
    examName: 'Gujarat OJAS',
    upload: 'signature',
    label: 'Signature',
    size: { width: 7.5, height: 2.5, unit: 'cm' },
    kb: { min: 10, max: 15 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['Sign in black or blue on white paper, then scan.', 'Signature 7.5 cm wide and 2.5 cm tall, JPG, 10 KB to 15 KB.'],
    status: 'confirmed',
    sources: [
      {
        ...OJAS_PAGE,
        quote:
          '(iii) The size of the photograph and signature should not be less than 10 KB and should not exceed 15 KB. … (v) For signature, sign in black/blue color on white paper and scan it and upload it in JPG format. (vi) Size of Signature should be 2.5 cm. in length and 7.5 cm. width.',
      },
    ],
  },
  // ---------------------------------------------------------------- US visa
  {
    id: 'us-visa-photo',
    examId: 'us-visa',
    examName: 'US visa',
    upload: 'photo',
    label: 'Digital photo',
    minPx: { width: 600, height: 600, unit: 'px' },
    maxPx: { width: 1200, height: 1200, unit: 'px' },
    aspect: { min: 1, max: 1 },
    kb: { max: 240 },
    compressionMax: 20,
    formats: ['jpg'],
    background: 'white',
    colour: 'colour',
    nameDateStrip: false,
    rules: [
      'Square: 600 × 600 to 1200 × 1200 pixels, colour, JPEG, 240 kB or less, compression 20:1 or less.',
      'Head 50% to 69% of the photo’s height, chin to top of the head. Full face, facing the camera, neutral expression, both eyes open.',
      'Plain white or off-white background. Taken within the last 6 months.',
      'No glasses (except rare medical cases), no headphones or hands-free devices.',
      'The embassy or consulate decides whether to accept the photo.',
    ],
    status: 'confirmed',
    notes: ['The State Department also offers its own free photo cropping tool on travel.state.gov.'],
    sources: [
      {
        ...US_DIGITAL,
        quote:
          'Dimensions: The image dimensions must be in a square aspect ratio (the height must be equal to the width). Minimum acceptable dimensions are 600 x 600 pixels. Maximum acceptable dimensions are 1200 x 1200 pixels. … Color: The image must be in color (24 bits per pixel) in sRGB color space … File Format: The image must be in JPEG file format … File Size: The image must be less than or equal to 240 kB (kilobytes). … The compression ratio should be less than or equal to 20:1.',
      },
      {
        ...US_PHOTOS,
        quote:
          'Sized such that the head is between 1 inch and 1 3/8 inches (22 mm and 35 mm) or 50% and 69% of the image’s total height from the bottom of the chin to the top of the head. … Taken within the last 6 months … Taken in front of a plain white or off-white background … Eyeglasses are no longer allowed in new visa photos, except in rare circumstances when eyeglasses cannot be removed for medical reasons … The acceptance of your digital image or photo is at the discretion of the U.S. embassy or consulate where you apply.',
      },
    ],
  },
  // ---------------------------------------------------------------- GPSC
  {
    id: 'gpsc-photo',
    examId: 'gpsc',
    examName: 'GPSC',
    upload: 'photo',
    label: 'Photo',
    size: { width: 3.6, height: 5, unit: 'cm' },
    kb: { max: 15 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['Photo 5 cm tall and 3.6 cm wide.', 'File size up to 15 KB.'],
    status: 'confirmed',
    notes: GPSC_NOTES,
    sources: [{ ...GPSC_GUIDE, quote: '28. Please upload the photograph in this section with the given dimension i.e. 5 cm x 3.6 cm and file size must be 15 KB.' }],
  },
  {
    id: 'gpsc-signature',
    examId: 'gpsc',
    examName: 'GPSC',
    upload: 'signature',
    label: 'Signature',
    size: { width: 7.5, height: 2.5, unit: 'cm' },
    kb: { max: 15 },
    formats: ['jpg'],
    nameDateStrip: false,
    rules: ['Signature 7.5 cm wide and 2.5 cm tall.', 'File size up to 15 KB.'],
    status: 'confirmed',
    notes: GPSC_NOTES,
    sources: [{ ...GPSC_GUIDE, quote: '29. In the upload Signature section upload your signature in the given dimension of 2.5 cm x 7.5 cm with file size must be 15 KB.' }],
  },
];

export function specsForExam(examId: string): PhotoSpec[] {
  return photoSpecs.filter((s) => s.examId === examId);
}

export function specById(id: string): PhotoSpec | undefined {
  return photoSpecs.find((s) => s.id === id);
}
