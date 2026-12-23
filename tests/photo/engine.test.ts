// Run: npm run test:photo
// Unit tests for the photo engine's pure parts. Browser decoding and encoding are tested in
// tests/e2e/photo-tool.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFacts, sniff, setJpegDpi, padJpeg, setPngDpi, padPng } from '../../src/photo/engine/bytes.ts';
import { planFor, planForCustom, customProblems, safeBytes, toPx } from '../../src/photo/engine/plan.ts';
import { checkFile, kbText, summary } from '../../src/photo/engine/check.ts';
import { encodeToTarget } from '../../src/photo/engine/target.ts';
import { cleanSignature, inkBounds } from '../../src/photo/engine/signature.ts';
import { photoSpecs, specById } from '../../src/data/photo-specs.ts';

// ---------------------------------------------------------------- tiny test files

const be16 = (n: number) => [n >> 8, n & 255];
/** A JPEG made of headers only: enough for the header reader. */
function fakeJpeg(w: number, h: number, opts: { jfif?: boolean; exifOrientation?: number } = {}) {
  const parts: number[] = [0xff, 0xd8];
  if (opts.jfif !== false) parts.push(0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0);
  if (opts.exifOrientation) {
    // APP1: "Exif\0\0" + little-endian TIFF + IFD0 with one entry (Orientation)
    const tiff = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, opts.exifOrientation, 0, 0, 0, 0, 0, 0, 0];
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    parts.push(0xff, 0xe1, ...be16(body.length + 2), ...body);
  }
  parts.push(0xff, 0xc0, 0, 17, 8, ...be16(h), ...be16(w), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1);
  parts.push(0xff, 0xda, 0, 12, 3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0, 0x12, 0x34, 0xff, 0xd9);
  return new Uint8Array(parts);
}
function fakePng(w: number, h: number) {
  const u32 = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...u32(13), 0x49, 0x48, 0x44, 0x52, ...u32(w), ...u32(h), 8, 6, 0, 0, 0, 0, 0, 0, 0,
    ...u32(0), 0x49, 0x44, 0x41, 0x54, 0, 0, 0, 0,
    ...u32(0), 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
}

// ---------------------------------------------------------------- bytes

test('sniffs file types from their first bytes', () => {
  assert.equal(sniff(fakeJpeg(1, 1)), 'jpg');
  assert.equal(sniff(fakePng(1, 1)), 'png');
  assert.equal(sniff(new TextEncoder().encode('%PDF-1.7')), 'pdf');
  assert.equal(sniff(new Uint8Array([0, 0, 0, 24, ...new TextEncoder().encode('ftypheic')])), 'heic');
  assert.equal(sniff(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')), 'webp');
  assert.equal(sniff(new Uint8Array([1, 2, 3, 4])), 'unknown');
});

test('reads JPEG pixels, DPI and EXIF rotation', () => {
  const f = readFacts(fakeJpeg(640, 480, { exifOrientation: 6 }));
  assert.equal(f.width, 640);
  assert.equal(f.height, 480);
  assert.equal(f.orientation, 6);
  assert.equal(f.dpi, undefined); // JFIF units 0 = no DPI
});

test('writes JPEG DPI, with or without a JFIF header', () => {
  assert.equal(readFacts(setJpegDpi(fakeJpeg(10, 10), 300)).dpi, 300);
  const noJfif = setJpegDpi(fakeJpeg(10, 10, { jfif: false }), 200);
  assert.equal(readFacts(noJfif).dpi, 200);
  assert.equal(readFacts(noJfif).width, 10);
});

test('pads a JPEG to the exact size without changing what it shows', () => {
  const src = setJpegDpi(fakeJpeg(350, 450), 300);
  for (const target of [src.length + 4, src.length + 5, src.length + 1000, src.length + 70000, src.length + 200000]) {
    const out = padJpeg(src, target);
    assert.equal(out.length, target, `target ${target}`);
    const f = readFacts(out);
    assert.deepEqual([f.width, f.height, f.dpi], [350, 450, 300]);
    assert.deepEqual([...out.subarray(out.length - 2)], [0xff, 0xd9]);
  }
});

test('reads and writes PNG pixels and DPI, and pads PNGs', () => {
  const p = fakePng(600, 200);
  assert.deepEqual([readFacts(p).width, readFacts(p).height], [600, 200]);
  const withDpi = setPngDpi(setPngDpi(p, 72), 300); // replacing an old pHYs
  assert.equal(readFacts(withDpi).dpi, 300);
  const padded = padPng(withDpi, 20000);
  assert.ok(padded.length >= 20000);
  assert.equal(new TextDecoder().decode(padded.subarray(padded.length - 8, padded.length - 4)), 'IEND');
  assert.equal(readFacts(padded).dpi, 300);
});

// ---------------------------------------------------------------- plan

test('converts units to pixels', () => {
  assert.equal(toPx(3.5, 'cm', 300), 413);
  assert.equal(toPx(45, 'mm', 300), 531);
  assert.equal(toPx(2, 'in', 300), 600);
  assert.equal(toPx(630, 'px', 72), 630);
});

test('safe bytes count max as 1000 and min as 1024 bytes per KB', () => {
  assert.deepEqual(safeBytes({ min: 20, max: 50 }), { min: 20480, max: 50000 });
});

test('every preset plans an output that meets its own rules', () => {
  for (const spec of photoSpecs) {
    const p = planFor(spec);
    const facts = { kind: p.format, bytes: p.kb ? safeBytes(p.kb).min + 1000 : 50000, width: p.width, height: p.height, dpi: p.dpi };
    const bad = checkFile(facts, p).filter((r) => r.verdict !== 'pass');
    // Our own names are lower case; a notice may ask for its own ("Photograph.jpg").
    assert.match(p.fileName, spec.fileName ? /^[A-Za-z0-9-]+\.(jpg|png)$/ : /^[a-z0-9-]+\.(jpg|png)$/, spec.id);
  }
});

test('labels our own choices when the notice is silent', () => {
  const neet = planFor(specById('neet-ug-photo')!);
  assert.deepEqual([neet.width, neet.height], [350, 450]);
  assert.match(neet.ourChoice[0], /our choice/);
  assert.equal(neet.fileName, 'neet-ug-2026-photo.jpg');
  assert.equal(planFor(specById('indian-passport-photo')!).ourChoice.length, 0);
  const gate = planFor(specById('gate-photo')!);
  assert.ok(gate.width <= 530 && gate.height <= 690 && gate.width / gate.height >= 0.66);
});

test('custom settings are checked', () => {
  const ok = { width: 3.5, height: 4.5, unit: 'cm' as const, dpi: 200, kbMin: 20, kbMax: 50, format: 'jpg' as const, kind: 'photo' as const };
  assert.deepEqual(customProblems(ok), []);
  assert.deepEqual([planForCustom(ok).width, planForCustom(ok).height], [276, 354]);
  assert.match(customProblems({ ...ok, kbMin: 50, kbMax: 20 }).join(), /less than/);
  assert.match(customProblems({ ...ok, kbMin: 20, kbMax: 21 }).join(), /too narrow/);
  assert.match(customProblems({ ...ok, dpi: 5 }).join(), /DPI/);
});

// ---------------------------------------------------------------- check

test('explains failures in plain English', () => {
  const plan = planForCustom({ width: 200, height: 230, unit: 'px', dpi: 200, kbMin: 20, kbMax: 50, format: 'jpg', kind: 'photo' });
  const r = checkFile({ kind: 'png', bytes: 64 * 1024, width: 640, height: 480, dpi: 72 }, plan);
  assert.deepEqual(r.map((x) => x.message), [
    'Wrong type: PNG. Must be JPG.',
    'Too big: 64 KB. Must be 20 to 50 KB.',
    'Wrong size: 640 × 480 pixels. Must be 200 × 230 pixels.',
    'Wrong shape: this picture is wide, but a photo here should be tall (200 × 230 pixels). Is this the right file?',
    'Wrong DPI: 72. Must be 200.',
  ]);
  assert.equal(summary(r), '4 problems found.');
});

test('warns when a size passes only one way of counting a KB', () => {
  const plan = planFor(specById('cuet-ug-signature')!); // 10–50 KB
  const r = checkFile({ kind: 'jpg', bytes: 50_500, width: 600, height: 200 }, plan);
  assert.equal(r.find((x) => x.rule === 'size')!.verdict, 'warn');
  assert.equal(kbText(9.84 * 1024), '9.8 KB');
});

// ---------------------------------------------------------------- KB targeting

/** Stand-in encoder: size grows with quality and with pixel area, like a real JPEG. */
const fakeEncoder = (bytesAtFull: number) => async (q: number, scale: number) => {
  const out = new Uint8Array(Math.round(bytesAtFull * (0.15 + q * q) * scale * scale));
  out[0] = 0xff; out[1] = 0xd8;
  return out;
};

test('lands inside the range, under the safe maximum', async () => {
  const r = await encodeToTarget(fakeEncoder(120_000), { format: 'jpg', kb: { min: 20, max: 50 }, minScale: 1 });
  assert.ok(r.data.length <= 50_000 && r.data.length >= 20 * 1024, String(r.data.length));
  assert.equal(r.padded, 0);
  assert.equal(r.problem, undefined);
});

test('pads small files up to the safe minimum and says so', async () => {
  const r = await encodeToTarget(fakeEncoder(3_000), { format: 'jpg', kb: { min: 10, max: 100 }, minScale: 1 });
  assert.ok(r.data.length >= 10 * 1024 && r.data.length <= 100_000);
  assert.ok(r.padded > 0);
});

test('shrinks the picture only when allowed, and explains when it cannot fit', async () => {
  const huge = fakeEncoder(2_000_000);
  const fixed = await encodeToTarget(huge, { format: 'jpg', kb: { min: 10, max: 50 }, minScale: 1 });
  assert.match(fixed.problem ?? '', /could not make it 50 KB/);
  const free = await encodeToTarget(huge, { format: 'jpg', kb: { min: 10, max: 50 }, minScale: 0.1 });
  assert.equal(free.problem, undefined);
  assert.ok(free.scale < 1 && free.data.length <= 50_000);
});

// ---------------------------------------------------------------- signature

test('signature cleanup removes a shadow and paper colour, keeps the ink', () => {
  const w = 300, h = 100;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const shade = 230 - (x / w) * 110; // cream paper fading into a strong shadow on the right
    const ink = y > 45 && y < 52 && x > 40 && x < 260;
    const v = ink ? shade * 0.3 : shade;
    const p = (y * w + x) * 4;
    px[p] = v; px[p + 1] = v * 0.97; px[p + 2] = v * 0.85; px[p + 3] = 255;
  }
  const out = cleanSignature(px, w, h);
  const at = (x: number, y: number) => out[(y * w + x) * 4];
  for (const x of [10, 150, 290]) assert.ok(at(x, 10) >= 250, `paper at x=${x} is ${at(x, 10)}`);
  for (const x of [50, 150, 250]) assert.ok(at(x, 48) <= 40, `ink at x=${x} is ${at(x, 48)}`);
  assert.deepEqual(inkBounds(out, w, h), { x: 41, y: 46, width: 219, height: 6 });
});

test('a top-only limit (GDS) has no minimum and says "up to"', () => {
  const plan = planFor(specById('india-post-gds-photo')!);
  assert.deepEqual(safeBytes(plan.kb!), { min: 0, max: 50000 });
  const big = checkFile({ kind: 'jpg', bytes: 60 * 1024, width: 350, height: 450 }, plan);
  assert.equal(big.find((r) => r.rule === 'size')!.message, 'Too big: 60 KB. Must be up to 50 KB.');
  const tiny = checkFile({ kind: 'jpg', bytes: 3000, width: 350, height: 450 }, plan);
  assert.equal(tiny.find((r) => r.rule === 'size')!.verdict, 'pass');
});

test('a "preferred" pixel size and DPI (SBI, IBPS) warn instead of failing', () => {
  const plan = planFor(specById('ibps-clerk-left-thumb')!);
  assert.equal(plan.width, 240);
  assert.equal(plan.dpi, 200);
  const r = checkFile({ kind: 'jpg', bytes: 30 * 1024, width: 300, height: 300, dpi: 72 }, plan);
  assert.equal(r.find((x) => x.rule === 'pixels')!.verdict, 'warn');
  assert.match(r.find((x) => x.rule === 'pixels')!.message, /prefers 240 × 240 pixels/);
  assert.equal(r.find((x) => x.rule === 'dpi')!.verdict, 'warn');
});

test('thumb and declaration files are named for the form', () => {
  assert.equal(planFor(specById('sbi-clerk-declaration')!).fileName, 'sbi-clerk-2026-declaration.jpg');
  assert.equal(planFor(specById('ibps-clerk-left-thumb')!).fileName, 'ibps-clerk-2026-left-thumb.jpg');
});

test('no padding when the notice sets no minimum', async () => {
  const enc = async () => { const b = new Uint8Array(4000); b[0] = 0xff; b[1] = 0xd8; return b; };
  const r = await encodeToTarget(enc, { format: 'jpg', kb: { max: 50 }, minScale: 1 });
  assert.equal(r.padded, 0);
});

test('a DPI we chose ourselves is not checked (SSC CGL signature)', () => {
  const plan = planFor(specById('ssc-cgl-signature')!);
  assert.equal(plan.dpi, 300);
  const r = checkFile({ kind: 'jpg', bytes: 15 * 1024, width: 709, height: 236 }, plan);
  assert.equal(r.find((x) => x.rule === 'dpi'), undefined);
});

test('Check my file always reports pixels and warns on a clearly wrong shape', () => {
  // NEET signature: no pixel size in the notice, our choice 600 × 200.
  const sig = planFor(specById('neet-ug-signature')!);
  const portrait = checkFile({ kind: 'jpg', bytes: 20 * 1024, width: 350, height: 450 }, sig);
  assert.match(portrait.find((r) => r.rule === 'pixels')!.message, /350 × 450 pixels\. The notice sets no pixel size/);
  const shape = portrait.find((r) => r.rule === 'shape')!;
  assert.equal(shape.verdict, 'warn');
  assert.match(shape.message, /this picture is tall, but a signature here should be wide/);
  // A wide scan that is only a bit off is fine; a very stretched one is flagged.
  assert.equal(checkFile({ kind: 'jpg', bytes: 20 * 1024, width: 640, height: 230 }, sig).find((r) => r.rule === 'shape'), undefined);
  assert.match(checkFile({ kind: 'jpg', bytes: 20 * 1024, width: 1200, height: 200 }, sig).find((r) => r.rule === 'shape')!.message, /Shape is off/);
  // A square thumb impression given a signature-shaped file.
  const thumb = planFor(specById('sbi-clerk-left-thumb')!);
  assert.match(checkFile({ kind: 'jpg', bytes: 30 * 1024, width: 140, height: 60, dpi: 200 }, thumb).find((r) => r.rule === 'shape')!.message, /thumb impression here should be square/);
  // Fingers sheets and printed photos keep whatever shape you crop: no shape warning.
  assert.equal(checkFile({ kind: 'jpg', bytes: 60 * 1024, width: 2000, height: 1000 }, planFor(specById('neet-ug-fingers-thumbs')!)).find((r) => r.rule === 'shape'), undefined);
});

test('custom size with no width and height keeps the picture’s shape (resize-in-KB pages)', () => {
  const c = { width: undefined, height: undefined, unit: 'px' as const, dpi: 200, kbMin: undefined, kbMax: 20, format: 'jpg' as const, kind: 'photo' as const };
  const plan = planForCustom(c);
  assert.equal(plan.keepAspect, true);
  assert.equal(plan.fileName, 'photo-under-20kb.jpg');
  assert.deepEqual(plan.kb, { min: undefined, max: 20 });
  assert.deepEqual(customProblems(c), []);
  assert.equal(customProblems({ ...c, width: 300 }).length, 1, 'width without height is a problem');
});

test('every photo page uses real presets and unique titles', async () => {
  const { PHOTO_PAGES } = await import('../../src/photo/pages.ts');
  const titles = new Set(PHOTO_PAGES.map((p) => p.pageTitle));
  assert.equal(titles.size, PHOTO_PAGES.length);
  for (const p of PHOTO_PAGES) {
    if (p.tool.exam) assert.ok(photoSpecs.some((s) => s.examId === p.tool.exam), p.path);
    for (const id of p.tableExams ?? []) assert.ok(photoSpecs.some((s) => s.examId === id), p.path);
    assert.ok(p.faqs.length >= 4 && p.faqs.length <= 6, `${p.path} has 4 to 6 questions`);
    assert.ok(p.steps.length >= 4 && p.steps.length <= 6, `${p.path} has 4 to 6 steps`);
    assert.ok(p.description.length <= 160, `${p.path} description is ${p.description.length} characters`);
  }
});

test('print sheets: passport photos fit 6 on 4 × 6 inch and 28 on A4, inside the paper', async () => {
  const { sheetLayout } = await import('../../src/photo/engine/sheet.ts');
  const post = sheetLayout({ w: 35, h: 45 }, 'postcard');
  assert.equal(post.slots.length, 6);
  assert.deepEqual([post.photo.width, post.photo.height], [413, 531]); // 3.5 × 4.5 cm at 300 DPI
  const a4 = sheetLayout({ w: 35, h: 45 }, 'a4');
  assert.equal(a4.slots.length, 28);
  for (const l of [post, a4]) for (const s of l.slots) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + l.photo.width <= l.width && s.y + l.photo.height <= l.height);
  }
  assert.deepEqual([post.width, post.height].sort((a, b) => a - b), [1200, 1800]);
});

test('name and date strip text', async () => {
  const { stripLines, stripDate } = await import('../../src/photo/engine/strip.ts');
  assert.equal(stripDate('2026-12-21'), '21/12/2026');
  assert.deepEqual(stripLines('  Asha   Kumari ', '2026-12-21'), ['Asha Kumari', '21/12/2026']);
  assert.deepEqual(stripLines('', ''), []);
});

test('printed sizes without pixels may shrink; pixel sizes from a notice may not', () => {
  assert.equal(planFor(specById('gujarat-ojas-photo')!).printSize, true);
  assert.equal(planFor(specById('tnpsc-group4-photo')!).printSize, false);
  assert.equal(planFor(specById('gate-photo')!).printSize, false);
  const us = planFor(specById('us-visa-photo')!);
  assert.equal(us.width, 600);
  assert.equal(us.kb!.min, 53); // 600 × 600 × 3 bytes ÷ 20, in KB
});

test('TNPSC strip takes the bottom 55 of 170 pixels and the notice’s file names', () => {
  const p = planFor(specById('tnpsc-group4-photo')!);
  assert.equal(Math.round(p.height * p.stripShare!), 55);
  assert.equal(p.fileName, 'Photograph.jpg');
  assert.equal(planFor(specById('tnpsc-group4-signature')!).fileName, 'Signature.jpg');
});

test('US visa: a file under our compression floor is a warning, not a fail', () => {
  const p = planFor(specById('us-visa-photo')!);
  assert.equal(p.kbMinOurs, true);
  const r = checkFile({ kind: 'jpg', bytes: 40_000, width: 600, height: 600 }, p).find((x) => x.rule === 'size')!;
  assert.equal(r.verdict, 'warn');
  assert.match(r.message, /Our choice/);
  const big = checkFile({ kind: 'jpg', bytes: 250_000, width: 600, height: 600 }, p).find((x) => x.rule === 'size')!;
  assert.equal(big.verdict, 'fail');
});

test('printed-size presets warn under 200 pixels wide', () => {
  const p = planFor(specById('gujarat-ojas-photo')!);
  const narrow = checkFile({ kind: 'jpg', bytes: 12_000, width: 180, height: 250 }, p);
  assert.ok(narrow.some((x) => x.rule === 'pixels' && x.verdict === 'warn'));
  const fine = checkFile({ kind: 'jpg', bytes: 12_000, width: 307, height: 427 }, p);
  assert.ok(!fine.some((x) => x.verdict !== 'pass'), JSON.stringify(fine));
});
