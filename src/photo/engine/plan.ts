// Turns an official requirement (PhotoSpec) or custom settings into one concrete output:
// pixel size, format, file-size range and DPI. Anything the notice does not say, we choose,
// and we say so in `ourChoice` so the page can label it honestly.
import type { PhotoSpec, Unit, Format, UploadKind } from '../../data/photo-specs';

export interface Plan {
  id: string;
  kind: UploadKind;
  /** Output pixels. When `keepAspect` is set, these are the largest allowed and the crop is free. */
  width: number;
  height: number;
  keepAspect: boolean;
  format: Format;
  kb?: { min?: number; max: number };
  dpi?: number;
  /** Rules the file must meet, for Check my file. */
  exactPx?: { width: number; height: number };
  /** The notice prefers exactPx and the DPI but does not require them: Check my file warns. */
  sizePreferred?: boolean;
  /** The DPI comes from the notice (or the user's custom settings), so Check my file tests it. */
  dpiRequired?: boolean;
  minPx?: { width: number; height: number };
  maxPx?: { width: number; height: number };
  aspect?: { min: number; max: number };
  formats: Format[];
  /** Plain-English notes on values we chose because the notice is silent. */
  ourChoice: string[];
  fileName: string;
  /** Share of the frame the face or signature should cover, for the crop guide. */
  coverage?: { min: number; max: number; of: 'face' | 'signature' };
  /** Share of the height the name and date strip takes. Absent: STRIP_SHARE. */
  stripShare?: number;
  /** Pixels come from a printed size at our DPI, so they may shrink (with the DPI) to meet the KB limit. */
  printSize?: boolean;
  /** `kb.min` is our choice, not the notice's (US visa compression floor): Check my file warns, never fails. */
  kbMinOurs?: boolean;
}

export interface CustomSettings {
  /** Leave both out to keep the picture's own shape (the "resize to 20 KB" pages). */
  width?: number;
  height?: number;
  unit: Unit;
  dpi: number;
  kbMin?: number;
  kbMax?: number;
  format: Format;
  kind: 'photo' | 'signature';
}

/** Print size used when a notice gives centimetres but no pixels. */
export const PRINT_DPI = 300;
/** Approved by Aman (Phase 1): NTA gives no pixels, so we use a 3.5 : 4.5 photo. */
export const NTA_PHOTO = { width: 350, height: 450 };
/** Our default for signatures when the notice gives no pixels: 3 : 1. */
export const PLAIN_SIGNATURE = { width: 600, height: 200 };
/** Narrowest a printed-size photo or signature may shrink to when meeting a KB limit (Aman, Phase 4). */
export const MIN_PRINT_WIDTH = 200;
/** Longest side for scans such as fingerprint sheets when no size is given. */
export const SCAN_LONG_EDGE = 1600;

export function toPx(value: number, unit: Unit, dpi: number): number {
  const inches = unit === 'in' ? value : unit === 'cm' ? value / 2.54 : unit === 'mm' ? value / 25.4 : NaN;
  return Math.round(unit === 'px' ? value : inches * dpi);
}

/** Byte limits that pass whichever way a portal counts a kilobyte (1000 or 1024 bytes). */
export function safeBytes(kb: { min?: number; max: number }) {
  return { min: (kb.min ?? 0) * 1024, max: kb.max * 1000 };
}

/** "20 to 50 KB" or "up to 50 KB". */
export function kbRangeText(kb: { min?: number; max: number }) {
  return kb.min ? `${kb.min} to ${kb.max} KB` : `up to ${kb.max} KB`;
}

/** Ink on white paper: signature, thumb impression, declaration. These get the paper clean-up. */
export function isInk(kind: UploadKind) {
  return kind === 'signature' || kind === 'left-thumb' || kind === 'declaration';
}

const unitName: Record<Unit, string> = { px: 'px', cm: 'cm', mm: 'mm', in: 'inch' };

export function yearOf(spec: PhotoSpec): number | undefined {
  const years = spec.sources.map((s) => s.noticeYear).filter((y): y is number => typeof y === 'number');
  return years.length ? Math.max(...years) : undefined;
}

const fileKind: Record<UploadKind, string> = {
  photo: 'photo',
  signature: 'signature',
  'fingers-thumbs': 'fingers-thumbs',
  'left-thumb': 'left-thumb',
  declaration: 'declaration',
  'print-photo': 'print-photo',
};

export function planFor(spec: PhotoSpec): Plan {
  const ourChoice: string[] = [];
  const format = spec.formats.includes('jpg') ? 'jpg' : spec.formats[0];
  let width: number;
  let height: number;
  let keepAspect = false;
  let dpi = spec.dpi;
  let exactPx: Plan['exactPx'];

  if (spec.size?.unit === 'px') {
    width = spec.size.width;
    height = spec.size.height;
    exactPx = { width, height };
  } else if (spec.size && spec.maxPx) {
    // A shape in cm plus a pixel range (GATE): the largest size that keeps the shape.
    const ratio = spec.size.width / spec.size.height;
    height = spec.maxPx.height;
    width = Math.floor(height * ratio);
    if (width > spec.maxPx.width) { width = spec.maxPx.width; height = Math.floor(width / ratio); }
    ourChoice.push(`${width} × ${height} pixels: the largest size allowed in the ${spec.size.width} × ${spec.size.height} ${unitName[spec.size.unit]} shape.`);
  } else if (spec.size) {
    dpi = dpi ?? PRINT_DPI;
    width = toPx(spec.size.width, spec.size.unit, dpi);
    height = toPx(spec.size.height, spec.size.unit, dpi);
    if (!spec.dpi) ourChoice.push(`${dpi} DPI, a normal print quality, so it prints at ${spec.size.width} × ${spec.size.height} ${unitName[spec.size.unit]}.`);
  } else if (spec.minPx && spec.maxPx && spec.compressionMax) {
    // US visa: the smallest allowed size leaves the most room between the compression floor and the kB cap.
    width = spec.minPx.width;
    height = spec.minPx.height;
    ourChoice.push(`${width} × ${height} pixels: the smallest size allowed, which keeps the file under the size limit without heavy compression.`);
  } else if (spec.maxPx && spec.aspect) {
    // A pixel range and a shape range (GATE signature): the middle shape at the largest size.
    const ratio = (spec.aspect.min + spec.aspect.max) / 2;
    width = spec.maxPx.width;
    height = Math.round(width / ratio);
    if (height > spec.maxPx.height) { height = spec.maxPx.height; width = Math.round(height * ratio); }
    ourChoice.push(`${width} × ${height} pixels: the largest size allowed, in the middle of the allowed shape.`);
  } else if (spec.minPx && !spec.maxPx && spec.upload === 'photo') {
    // Only a minimum (UK visa): one and a half times the minimum, in the same shape.
    width = Math.round(spec.minPx.width * 1.5);
    height = Math.round(spec.minPx.height * 1.5);
    ourChoice.push(`${width} × ${height} pixels: above the minimum of ${spec.minPx.width} × ${spec.minPx.height}, in the same shape. The notice sets no exact size, so this is our choice.`);
  } else if (spec.upload === 'photo') {
    ({ width, height } = NTA_PHOTO);
    ourChoice.push(`${width} × ${height} pixels (passport shape, 3.5 : 4.5). The notice gives no pixel size, so this is our choice.`);
  } else if (spec.upload === 'signature') {
    ({ width, height } = PLAIN_SIGNATURE);
    ourChoice.push(`${width} × ${height} pixels (3 : 1). The notice gives no pixel size, so this is our choice.`);
  } else {
    width = height = SCAN_LONG_EDGE;
    keepAspect = true;
    ourChoice.push(`Your crop is kept as it is, up to ${SCAN_LONG_EDGE} pixels on the longest side. The notice gives no pixel size.`);
  }

  const year = yearOf(spec);
  let kb = spec.kb;
  let kbMinOurs = false;
  if (spec.compressionMax && kb) {
    // A 24-bit picture holds 3 bytes a pixel; the ratio sets how small the file may get.
    const minKb = Math.ceil((width * height * 3) / spec.compressionMax / 1024);
    if (!kb.min || kb.min < minKb) {
      kb = { min: minKb, max: kb.max };
      kbMinOurs = true;
      ourChoice.push(`At least ${minKb} KB, so the compression stays at or under ${spec.compressionMax}:1 at ${width} × ${height} pixels.`);
    }
  }
  return {
    id: spec.id,
    kind: spec.upload,
    width,
    height,
    keepAspect,
    format,
    kb,
    dpi,
    exactPx,
    sizePreferred: spec.sizePreferred,
    dpiRequired: spec.dpi !== undefined,
    minPx: spec.minPx && { width: spec.minPx.width, height: spec.minPx.height },
    maxPx: spec.maxPx && { width: spec.maxPx.width, height: spec.maxPx.height },
    aspect: spec.aspect,
    formats: spec.formats,
    ourChoice,
    fileName: spec.fileName ?? `${spec.examId}${year ? `-${year}` : ''}-${fileKind[spec.upload]}.${format === 'jpg' ? 'jpg' : format}`,
    coverage: spec.coverage,
    stripShare: spec.stripShare,
    kbMinOurs,
    printSize: !!spec.size && spec.size.unit !== 'px' && !spec.dpi && !spec.maxPx,
  };
}

export function planForCustom(c: CustomSettings): Plan {
  const kb = c.kbMax !== undefined
    ? { min: c.kbMin, max: c.kbMax }
    : c.kbMin !== undefined ? { min: c.kbMin, max: 100000 } : undefined;
  const free = c.width === undefined && c.height === undefined;
  if (free) {
    // Keep the shape you crop, up to SCAN_LONG_EDGE pixels on the long side.
    return {
      id: 'custom', kind: c.kind, width: SCAN_LONG_EDGE, height: SCAN_LONG_EDGE, keepAspect: true,
      format: c.format, kb, dpi: c.dpi, dpiRequired: true, formats: [c.format], ourChoice: [],
      fileName: `${c.kind}${kb ? `-${kb.max < 100000 ? `under-${kb.max}kb` : 'resized'}` : '-resized'}.${c.format}`,
    };
  }
  const width = toPx(c.width ?? 0, c.unit, c.dpi);
  const height = toPx(c.height ?? 0, c.unit, c.dpi);
  return {
    id: 'custom',
    kind: c.kind,
    width,
    height,
    keepAspect: false,
    format: c.format,
    kb,
    dpi: c.dpi,
    dpiRequired: true,
    exactPx: { width, height },
    formats: [c.format],
    ourChoice: [],
    fileName: `${c.kind}-${width}x${height}.${c.format}`,
  };
}

/** Problems with custom settings, in plain English. Empty when they are fine. */
export function customProblems(c: CustomSettings): string[] {
  const out: string[] = [];
  if (!(c.dpi >= 30 && c.dpi <= 1200)) out.push('DPI must be between 30 and 1200.');
  if ((c.width === undefined) !== (c.height === undefined)) {
    out.push('Fill in both width and height, or leave both empty to keep your picture’s shape.');
  } else if (c.width !== undefined && c.height !== undefined) {
    const w = toPx(c.width, c.unit, c.dpi);
    const h = toPx(c.height, c.unit, c.dpi);
    if (!(w >= 20 && h >= 20)) out.push('Width and height must each be at least 20 pixels.');
    if (w * h > 25_000_000) out.push('That is too large. Keep it under 25 megapixels.');
  }
  if (c.kbMin !== undefined && !(c.kbMin > 0)) out.push('Minimum KB must be more than 0.');
  if (c.kbMax !== undefined && !(c.kbMax > 0)) out.push('Maximum KB must be more than 0.');
  if (c.kbMin !== undefined && c.kbMax !== undefined && c.kbMin >= c.kbMax) out.push('Minimum KB must be less than maximum KB.');
  if (c.kbMin !== undefined && c.kbMax !== undefined && c.kbMax * 1000 < c.kbMin * 1024 + 1024) {
    out.push('The KB range is too narrow to land in safely. Make it at least 2 KB wide.');
  }
  return out;
}
