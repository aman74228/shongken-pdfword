// Lands a file inside a KB range on the safe side.
// The encoder is passed in, so the browser uses the canvas and tests use a stand-in.
import type { Format } from '../../data/photo-specs';
import { padJpeg, padPng, setJpegDpi, setPngDpi } from './bytes.ts';
import { safeBytes } from './plan.ts';

/** Encodes the current picture at a JPEG quality (0–1) and a scale (1 = full size). */
export type Encoder = (quality: number, scale: number) => Promise<Uint8Array>;

export interface TargetOptions {
  format: Format;
  kb?: { min?: number; max: number };
  dpi?: number;
  /** Smallest scale we may shrink to when even low quality is too big. 1 = never shrink. */
  minScale: number;
  /**
   * The notice sets a printed size (cm) but no pixels or DPI: when we shrink, the DPI
   * shrinks with it, so the file still prints at the same size.
   */
  dpiFollowsScale?: boolean;
}

export interface TargetResult {
  data: Uint8Array;
  quality: number;
  scale: number;
  /** Bytes added to reach the minimum size, 0 if none. */
  padded: number;
  /** Set when the range could not be reached; plain English. */
  problem?: string;
}

const LOWEST_QUALITY = 0.35; // below this, faces and handwriting break up
const HIGH_QUALITY = 0.92;

async function bestUnder(encode: Encoder, max: number, scale: number) {
  let lo = LOWEST_QUALITY, hi = 0.98;
  let best: { data: Uint8Array; q: number } | undefined;
  const top = await encode(hi, scale);
  if (top.length <= max) return { data: top, q: hi };
  for (let k = 0; k < 7; k++) {
    const q = (lo + hi) / 2;
    const d = await encode(q, scale);
    if (d.length <= max) { best = { data: d, q }; lo = q; } else hi = q;
  }
  if (!best) {
    const d = await encode(LOWEST_QUALITY, scale);
    if (d.length <= max) best = { data: d, q: LOWEST_QUALITY };
  }
  return best;
}

export async function encodeToTarget(encode: Encoder, o: TargetOptions): Promise<TargetResult> {
  const withDpi = (d: Uint8Array, scale = 1) => {
    const dpi = o.dpi && (o.dpiFollowsScale ? Math.round(o.dpi * scale) : o.dpi);
    return dpi ? (o.format === 'png' ? setPngDpi(d, dpi) : setJpegDpi(d, dpi)) : d;
  };
  const pad = (d: Uint8Array, n: number) => (o.format === 'png' ? padPng(d, n) : padJpeg(d, n));

  if (!o.kb) {
    const q = o.format === 'jpg' ? HIGH_QUALITY : 1;
    return { data: withDpi(await encode(q, 1)), quality: q, scale: 1, padded: 0 };
  }

  const safe = safeBytes(o.kb);
  // Aim a little inside the edges so DPI bytes and rounding never tip us over.
  const max = safe.max - 256;
  // Pad only when the notice sets a minimum.
  const min = o.kb.min ? safe.min + 512 : 0;

  let scale = 1;
  let found: { data: Uint8Array; q: number } | undefined;
  for (;;) {
    if (o.format === 'png') {
      const d = await encode(1, scale);
      if (d.length <= max) found = { data: d, q: 1 };
    } else {
      found = await bestUnder(encode, max, scale);
    }
    if (found || scale <= o.minScale) break;
    scale = Math.max(o.minScale, scale * 0.85);
  }

  if (!found) {
    const smallest = await encode(o.format === 'png' ? 1 : LOWEST_QUALITY, scale);
    return {
      data: withDpi(smallest, scale), quality: LOWEST_QUALITY, scale, padded: 0,
      problem: `We could not make it ${o.kb.max} KB or smaller without spoiling the picture.${o.minScale < 1 ? '' : ' The pixel size is fixed, so we cannot shrink it.'} Try a tighter crop or a plainer background.`,
    };
  }

  let data = withDpi(found.data, scale);
  let padded = 0;
  if (data.length < min) {
    const before = data.length;
    data = pad(data, Math.min(min, max));
    padded = data.length - before;
  }
  return { data, quality: found.q, scale, padded };
}
