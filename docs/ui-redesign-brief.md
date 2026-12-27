# Shongken UI redesign brief

You are the product designer and front-end developer for a full visual redesign of Shongken. I am Aman, a UI/UX designer, and I have approved this direction. Keep every feature working exactly as it does now: this is a visual and layout change, not a rebuild of the tools.

## Start here

1. Create a branch called `ui-refresh` from the branch the live preview is built from. Do not push to `main`: the domain move happens between 7 and 10 January.
2. Save this brief as `docs/ui-redesign-brief.md`.
3. In `CLAUDE.md`, **replace** the old design direction (dark purple and black palette, Schibsted Grotesk, the "do not swap the hues" rule) with the Design system section below. Keep every other rule in `CLAUDE.md` (privacy, photo tool rules, licences, SEO) unchanged.
4. Ask me up to 3 questions only if something blocks you. Then do **Phase A** and stop.

After each phase: run all existing tests, run Lighthouse on mobile, push the branch, and send me desktop (1440 px) and phone (390 px) screenshots. Wait for my go-ahead.

## Direction: Notion's calm plus Stripe's polish

- **From Notion:** a white page, warm greys, near-black text, quiet surfaces and lots of space. It feels calm and trustworthy.
- **From Stripe:** confident large headlines, precise alignment, crisp detail and a sense of a serious global company.
- **Result:** professional, modern and clean. It should look like a large, established company, while staying simple enough for a student or parent on a cheap phone.
- **Purple stays only as a thin thread:** buttons, links, focus rings and small highlights. Everything else is white, warm grey and near-black.

Look at stripe.com and notion.com for feel only. **Do not copy** their layouts, text, illustrations, icons or code.

## Design system

### Colour
| Token | Value | Use |
|---|---|---|
| `bg` | `#FFFFFF` | Page |
| `surface` | `#F7F7F5` | Soft section bands, tool option backgrounds |
| `surface-2` | `#F1F1EF` | Hover on surfaces, selected chips |
| `border` | `#E9E9E7` | All dividers and card borders |
| `border-strong` | `#D3D3CF` | Inputs, drop zone outline |
| `text` | `#191919` | Headings and body |
| `text-muted` | `#6B6B6B` | Secondary text |
| `accent` | `#6E3BEA` | Primary buttons (white text), links |
| `accent-hover` | `#5B2BD6` | Button hover |
| `accent-tint` | `#F3EEFF` | Selected states, small badges |
| `success` | `#0F7B3F` on `#E8F5EE` | Pass messages |
| `warning` | `#8A5A00` on `#FFF6E0` | Warnings, "Our choice" notes |
| `error` | `#B42318` on `#FDECEA` | Fail messages |

Check every text and background pair for WCAG 2.2 AA contrast and adjust shades if one fails. Explain any change.

### Type
- **Inter**, self-hosted (SIL OFL), one family for everything. Use tabular numbers for sizes and KB values.
- Desktop: H1 56 to 64 px, weight 600, letter spacing -0.03em, line height 1.05. H2 36 to 40 px. H3 20 to 22 px.
- Phone: H1 36 to 40 px, H2 28 px.
- Body 17 px, line height 1.6. Small text 14 px. Never below 13 px.
- Keep the Devanagari and Gujarati fonts the Word to PDF engine needs; this change is only for the site's own text.

### Shape and space
- Spacing in multiples of 8. Page width 1200 px max, 24 px side padding on phones.
- Radius: cards 12 px, inputs and buttons 10 px, chips fully rounded.
- Borders do the work, not shadows. One soft shadow is allowed only for dropdown menus and the tool card on desktop.
- Section rhythm: white section, soft grey band, white section. Never two grey bands in a row.

### Icons
- One open-source line icon set (Lucide, ISC licence), bundled locally, 1.5 px stroke, 20 px. List it in `/licenses/`.
- One icon per tool, used the same way everywhere (menu, tool grid, tool page header).

### Motion
- Hovers and state changes 150 to 200 ms, ease-out. Respect `prefers-reduced-motion`.
- Keep one signature moment: the Word page folding into a PDF in the homepage hero, redrawn in the new style (line art, near-black with one purple accent). Nothing else animates on its own.

### Never
- No dark sections, purple backgrounds, gradients, glows, blurred blobs, glass effects or gradient text.
- No stock photos, emoji icons or illustrations of people.
- No fake proof: no ratings, user counts, testimonials or "trusted by" logos.

## Components

1. **Header:** white, sticky, thin bottom border. "Shongken" wordmark in Inter 600. "PDF tools" and "Photo tools" dropdown menus with an icon and one-line description per tool, plus "Questions". On phones, one "Menu" button opening a full-screen list. Keyboard and screen reader accessible, closes on Escape and outside click, real links.
2. **Tool card:** white, 12 px radius, thin border. Segmented control for modes (Word to PDF / PDF to Word, Make my file / Check my file). Drop zone with a dashed `border-strong` outline that turns purple on drag-over. One purple primary button per state.
3. **Spec summary:** one line of key facts in tabular numbers, then "Details and sources" collapsed. The "Our choice" and conflict notes use the warning style, normal weight.
4. **Result states:** pass, warning and fail rows with an icon and plain text, using the status colours above.
5. **Tool grid:** cards with icon, name and one line, grouped under "PDF tools" and "Photo and signature tools". The whole card is the link; on hover the border darkens and the arrow moves 2 px.
6. **Privacy strip:** a soft grey band with a lock icon and three short facts: "Files never leave your device", "No sign-up", "Free".
7. **FAQ:** accordion with thin dividers, plus and minus icons.
8. **Footer:** white with a top border, four columns (PDF tools, Photo tools, Exams and visas, Company), the independence disclaimer, and the licences link.

## Pages

**Homepage, in order:**
1. Hero: left side H1 "Free PDF and photo tools that never upload your files." (refine the wording if you can make it sharper, keeping "PDF" and "photo"), a short line under it, the fold animation. Right side the Word to PDF tool card. On phones the tool card comes right after the H1 and one line.
2. Tool grid, grouped into PDF tools and Photo and signature tools.
3. Popular exams and visas as chips (NEET, JEE Main, SSC, GDS, TNPSC Group 4, Gujarat OJAS, US visa, UK visa).
4. Privacy strip.
5. Three steps: choose a file, we process it in your browser, download.
6. FAQ, then footer.
Keep the current title, description and structured data unless the brief or SEO rules in `CLAUDE.md` say otherwise.

**Tool and exam pages:** breadcrumb, H1, one-line intro, then the tool card, all above the fold on a phone. Below: requirements table, how-to steps, common rejection reasons, FAQ, related tools. Same components as the homepage.

**Legal and info pages:** a single readable column, 680 px max, on white.

## Quality bar

- Every existing test passes. Add visual checks for the header menus, tool card states and result states.
- Lighthouse mobile 95 or higher in all four categories on the homepage, Word to PDF, PDF to Word, exam photo resizer and one exam page. No layout shift.
- No more than 100 KB of JavaScript before a file is chosen, as before.
- WCAG 2.2 AA: contrast, keyboard use, visible focus rings in purple, screen reader labels.
- Check at 360, 390, 768, 1024 and 1440 px.

## Phases

- **Phase A, design system:** tokens, Inter, icons, all components above, shown on a page `/design-system/` (noindex). Screenshots, then stop.
- **Phase B, homepage and header** across the whole site.
- **Phase C, all tool and exam pages.**
- **Phase D, legal and info pages, footer, final checks,** and a list of anything that still looks inconsistent.

Begin with Phase A.
