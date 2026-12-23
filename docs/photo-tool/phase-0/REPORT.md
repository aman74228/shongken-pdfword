# Photo tool, Phase 0: official requirements (Wave 1)

Checked on 21 December 2026. Every number below comes from the exam body's own notice or website. The full quotes, page numbers and links are in `src/data/photo-specs.ts`. `npm run test:specs` fails if any entry loses its source, quote or check date.

## Found and added (13 presets, 6 exams/documents)

| Exam / document | Upload | Size in kB | Pixels / size | Other rules | Source | Notice year |
|---|---|---|---|---|---|---|
| NEET (UG) | Photo | 10–200 | not stated | JPG. White background. Colour or B&W. Face 80%, ears visible, no mask. Live webcam photo also taken. | Information Bulletin, p. 16 | 2026 |
| NEET (UG) | Signature | 10–100 | not stated | JPG | Information Bulletin, p. 16 | 2026 |
| NEET (UG) | Fingers and thumb impressions | **10–200 on p. 16, 50–300 on p. 17** | not stated | JPG. We use 50–200, which meets both. | Information Bulletin, pp. 16–17 | 2026 |
| NEET (UG) | Postcard photo (print) | – | 4 × 6 inch | Colour, white background | Information Bulletin, p. 17 | 2026 |
| JEE (Main) | Photo | 10–200 | not stated | JPG. Colour. White background. Face 80%, ears visible. Live photo also taken. | Information Bulletin, p. 8 | **2027** |
| JEE (Main) | Signature | 10–100 | not stated | JPG | Information Bulletin, p. 8 | **2027** |
| CUET (UG) | Photo | 10–200 | not stated | Same wording as JEE | Information Bulletin, p. 9 | 2026 |
| CUET (UG) | Signature | **10–50** | not stated | JPG. Smaller limit than NEET and JEE. | Information Bulletin, p. 9 | 2026 |
| GATE | Photo | 5–600 | 3.5 × 4.5 cm; 200×260 to 530×690 px; width ÷ height 0.66–0.89 | JPG. Colour. White background. Face 60–70%. | gate2027.iitm.ac.in, Photograph and Signature page | **2027** |
| GATE | Signature | 3–300 | 250×80 to 580×180 px; width ÷ height 2.75–3.75 | Black or dark blue ink. Signature fills 70–80%. No initials, no all-capitals. | Same page | **2027** |
| PAN card (Protean/NSDL and UTIITSL) | Photo for paper form (print) | – | 3.5 cm wide × 4.5 cm tall | Colour, white background, two copies | Form No. 93 instructions (Income-tax Rules, 2026) | 2026 |
| Indian passport | Digital photo | not stated | 630 × 810 px | Colour. White background. Face 80–85%. No software changes. | Guidelines for ICAO Compliant Photographs | undated |
| Indian passport | Photo for paper form (print) | – | 3.5 cm wide × 4.5 cm tall | Colour, plain white background. Computer prints not accepted. Only for DPC/SPC/CSC forms. | Application form instruction booklet v3.0, p. 2 | undated |

## Could not confirm (not shipped)

Rule 15 says stop when a site blocks us. Please download these yourself (from an Indian connection) and upload the PDFs here, and I will extract the rules.

| Exam | What happened | Where to look |
|---|---|---|
| SSC (CGL, CHSL, GD, MTS) | ssc.gov.in resets the connection from our server | https://ssc.gov.in → Notice board: the 2026 CGL, CHSL, GD and MTS notices |
| IBPS (PO, Clerk) | ibps.in resets the connection | https://www.ibps.in → CRP PO/MT and CRP Clerk notifications (annexure "Guidelines for scanning and upload of documents") |
| RRB (NTPC, Group D, ALP) | rrbapply.gov.in gives 502; rrbcdg.gov.in resets | Any regional RRB site (e.g. https://www.rrbcdg.gov.in): CEN 06/2025 and 07/2025 (NTPC), latest Group D and ALP CENs |
| SBI (Clerk, PO) | sbi.bank.in refuses non-browser downloads | Junior Associates 2026 (CRPD/CR/2026-27/17): https://sbi.bank.in/webfiles/uploads/files_2627/08/JA_2026_Detailed_Advt_Eng.pdf, and the latest PO advert on https://sbi.bank.in/web/careers/current-openings |
| UPSC | The CSE 2026 notice (05/2026-CSE) only says to follow "Instructions for uploading documents" on the login portal; no public page | https://upsconline.nic.in → Instructions (on the login screen) → photos and signature |
| India Post GDS | The notice server (indiapostgdsonline.cept.gov.in) returned 503 all day | https://indiapostgdsonline.gov.in → Descriptive Notification and annexures |
| PAN online upload | Only the paper-form photo size is published; no public pixel or kB rules for online uploads | Not needed unless we find an official page |

## Notices not yet out for 2027

| Exam | Using | Page note |
|---|---|---|
| NEET (UG) | 2026 bulletin | "Based on the 2026 notice. We will update when the 2027 notice is out." |
| CUET (UG) | 2026 bulletin | Same note |
| UPSC CSE | 2026 notice (rules not captured, see above) | Same note once added |

JEE (Main) 2027 and GATE 2027 are out and used.

## Things you should know

1. **Live photos are now normal.** NEET, JEE (Main), CUET, GATE and UPSC all take a webcam photo during the form *as well as* the uploaded file. The uploaded file is still required, so the tool still helps, but pages should say this.
2. **NTA gives no pixel sizes.** NEET, JEE and CUET give only kB, format, white background and "80% face". The tool has to choose sensible pixels for these. I suggest a passport ratio of 3.5 × 4.5 and a size large enough to stay clear (for example 350 × 450 px), shown to users as our choice, not as an official rule. Your call in Phase 1.
3. **NEET contradicts itself** on fingerprint file size (page 16 vs page 17). We target 50–200 kB, which passes both, and say so on the page.
4. **CUET's signature limit is 50 kB**, half of NEET and JEE. A "one flow for the whole form" must not reuse one exam's signature for another without re-checking.
5. **"Computer-generated photos are not acceptable" (NEET)** and **"unaltered by computer software" (passport)**: our honest-edits rule (crop, resize, compress, white background only) fits this, but the white background feature should stay clearly optional and gentle.
6. **SBI moved to sbi.bank.in.** Old sbi.co.in links redirect.

## Network

You approved these official hosts for this environment: nta.ac.in, neet/jeemain/cuet.nta.nic.in, cdnbbsr.s3waas.gov.in (government file server), ssc.gov.in, upsc.gov.in, upsconline, ibps.in, sbi.co.in, sbi.bank.in, RRB sites, India Post GDS, Protean and UTIITSL PAN sites, gate2027.iitm.ac.in, Passport Seva hosts. Requests were made one at a time with pauses, with a plain client, no logins, and no workarounds for blocks.
