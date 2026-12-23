// Browser-only picture helpers: open a file, draw the crop, encode with the canvas.
import type { Format } from '../../data/photo-specs';

/** Largest side we keep in memory. A 50 MP phone photo becomes about 12 MP. */
export const MAX_WORKING_EDGE = 4000;

export type Source = ImageBitmap | HTMLCanvasElement;
export const srcW = (s: Source) => s.width;
export const srcH = (s: Source) => s.height;

export class OpenError extends Error {
  constructor(public code: 'type' | 'empty' | 'heic' | 'decode' | 'memory', message: string) { super(message); }
}

/**
 * Decodes a picture, turned the right way up from its EXIF data, and shrinks very large ones.
 * Nothing is uploaded: the browser decodes the file on this device.
 */
export async function openPicture(file: Blob, kind: string): Promise<Source> {
  if (file.size === 0) throw new OpenError('empty', 'This file is empty.');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    if (kind === 'heic') {
      throw new OpenError('heic', 'This browser cannot open HEIC photos. On an iPhone, open this page in Safari, or set Camera → Formats to “Most Compatible” and take the photo again.');
    }
    throw new OpenError('decode', 'We could not open this picture. It may be damaged. Try saving it again as JPG.');
  }
  const long = Math.max(bmp.width, bmp.height);
  if (long <= MAX_WORKING_EDGE) return bmp;
  const k = MAX_WORKING_EDGE / long;
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  try {
    const small = await createImageBitmap(bmp, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    if (small.width === w) { bmp.close(); return small; }
    small.close();
  } catch { /* older browsers: fall through */ }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) { bmp.close(); throw new OpenError('memory', 'This device ran out of memory opening the picture. Try a smaller photo.'); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c;
}

export function release(s: Source | undefined) {
  if (!s) return;
  if ('close' in s) s.close();
  else { s.width = 0; s.height = 0; }
}

/** Where the picture sits in the crop frame. Offsets and scale are in frame pixels. */
export interface View {
  /** Frame pixels per source pixel. */
  scale: number;
  tx: number;
  ty: number;
  /** Quarter turns, 0–3. */
  quarter: number;
  /** Straighten, in degrees. */
  angle: number;
}

/** The size the picture covers after quarter turns. */
export function turnedSize(s: Source, quarter: number) {
  return quarter % 2 ? { w: srcH(s), h: srcW(s) } : { w: srcW(s), h: srcH(s) };
}

/** The smallest scale at which the picture still covers the whole frame (no white edges). */
export function coverScale(s: Source, v: Pick<View, 'quarter' | 'angle'>, fw: number, fh: number) {
  const { w, h } = turnedSize(s, v.quarter);
  const a = Math.abs((v.angle * Math.PI) / 180);
  // The rotated frame's bounding box must fit inside the picture.
  const bw = fw * Math.cos(a) + fh * Math.sin(a);
  const bh = fw * Math.sin(a) + fh * Math.cos(a);
  return Math.max(bw / w, bh / h);
}

/**
 * Draws the picture as seen in a frame of `fw` × `fh` frame pixels onto a canvas of `W` × `H`
 * (same shape as the frame).
 * The same function draws the preview and the final file, so what you see is what you get.
 */
export function drawView(ctx: CanvasRenderingContext2D, W: number, H: number, s: Source, v: View, fw: number) {
  const k = W / fw;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(W / 2 + v.tx * k, H / 2 + v.ty * k);
  ctx.rotate(((v.quarter * 90 + v.angle) * Math.PI) / 180);
  ctx.scale(v.scale * k, v.scale * k);
  ctx.drawImage(s, -srcW(s) / 2, -srcH(s) / 2);
  ctx.restore();
}

export function canvasToBytes(c: HTMLCanvasElement, format: Format, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    c.toBlob(
      (b) => (b ? b.arrayBuffer().then((a) => resolve(new Uint8Array(a)), reject) : reject(new OpenError('memory', 'The browser could not save the picture. Try a smaller photo.'))),
      format === 'png' ? 'image/png' : 'image/jpeg',
      quality,
    );
  });
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) throw new OpenError('memory', 'This device ran out of memory. Try a smaller photo or close other tabs.');
  return { c, ctx };
}
