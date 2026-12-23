// White background for photos, on the visitor's device.
// A small person-segmentation model (MediaPipe selfie segmenter, Apache-2.0) finds the person;
// everything else becomes white. The person's pixels are copied unchanged: no face, skin or
// feature is altered (rule 7). The model and its WebAssembly are served from our own site and
// downloaded only when the visitor turns this on.
import { url } from '../../lib/url';

/** Download size the visitor is told about before it starts (gzipped WebAssembly + model). */
export const BACKGROUND_DOWNLOAD_MB = 4;

type Segmenter = { segment(img: HTMLCanvasElement): { confidenceMasks?: { getAsFloat32Array(): Float32Array; width: number; height: number; close(): void }[]; close(): void } };
let ready: Promise<Segmenter> | undefined;

export function loadSegmenter(): Promise<Segmenter> {
  ready ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(new URL(url('photo-engine/wasm'), location.href).href.replace(/\/$/, ''));
    return (await ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: url('photo-engine/selfie_segmenter.tflite'), delegate: 'CPU' },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    })) as unknown as Segmenter;
  })();
  ready.catch(() => { ready = undefined; }); // a failed download can be tried again
  return ready;
}

/** How sure we are that a pixel is the person, sharpened so hair edges stay soft but backgrounds go fully white. */
export function edgeAlpha(confidence: number, lo = 0.25, hi = 0.75): number {
  if (confidence <= lo) return 0;
  if (confidence >= hi) return 1;
  const t = (confidence - lo) / (hi - lo);
  return t * t * (3 - 2 * t);
}

/**
 * Alpha for every mask pixel. Unsure patches that the background cannot reach (holes inside the
 * person, such as a pale cheek or glasses) are kept fully as the person, so the face is never lightened.
 */
/** Max (grow) or min (shrink) over a (2r+1) square, done as two passes. */
function morph(src: Float32Array, w: number, h: number, r: number, grow: boolean): Float32Array {
  const pick = grow ? Math.max : Math.min;
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = src[y * w + x];
    for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < w) v = pick(v, src[y * w + xx]); }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = tmp[y * w + x];
    for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < h) v = pick(v, tmp[yy * w + x]); }
    out[y * w + x] = v;
  }
  return out;
}

export function personAlpha(conf: Float32Array, w: number, h: number): Float32Array {
  let a: Float32Array = new Float32Array(conf.length);
  for (let i = 0; i < conf.length; i++) a[i] = edgeAlpha(conf[i]);
  // Close small bites in the outline (grow, then shrink back by the same amount).
  const r = Math.max(2, Math.round(Math.min(w, h) / 48));
  a = morph(morph(a, w, h, r, true), w, h, r, false);
  // Flood fill the background from the picture's edges through pixels that are mostly background.
  const bg = new Uint8Array(conf.length);
  const stack: number[] = [];
  const push = (i: number) => { if (!bg[i] && a[i] < 0.5) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop()!, x = i % w, y = (i - x) / w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  for (let i = 0; i < a.length; i++) if (!bg[i] && a[i] < 0.5) a[i] = 1;
  return a;
}

/** Share of the picture the model sees as the person (0–1). Very low means no person was found. */
export interface WhiteResult { canvas: HTMLCanvasElement; personShare: number }

export async function whiteBackground(src: CanvasImageSource & { width: number; height: number }): Promise<WhiteResult> {
  const seg = await loadSegmenter();
  const W = src.width, H = src.height;
  // The model works at 256 × 256; a 1024-pixel copy is plenty to feed it.
  const k = Math.min(1, 1024 / Math.max(W, H));
  const small = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) });
  small.getContext('2d')!.drawImage(src, 0, 0, small.width, small.height);
  const out = seg.segment(small);
  const mask = out.confidenceMasks?.[0];
  if (!mask) { out.close(); throw new Error('no mask'); }
  const conf = mask.getAsFloat32Array();
  const mw = mask.width, mh = mask.height;

  // Mask as an alpha picture at the model's size, then scaled smoothly to the full photo.
  const m = Object.assign(document.createElement('canvas'), { width: mw, height: mh });
  const mctx = m.getContext('2d')!;
  const img = mctx.createImageData(mw, mh);
  const alpha = personAlpha(conf, mw, mh);
  let person = 0;
  for (let i = 0; i < alpha.length; i++) {
    person += alpha[i];
    img.data[i * 4 + 3] = Math.round(alpha[i] * 255);
  }
  mctx.putImageData(img, 0, 0);
  mask.close(); out.close();

  const cut = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const cctx = cut.getContext('2d')!;
  cctx.drawImage(src, 0, 0);
  cctx.globalCompositeOperation = 'destination-in';
  cctx.imageSmoothingQuality = 'high';
  cctx.drawImage(m, 0, 0, W, H);

  const white = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const wctx = white.getContext('2d')!;
  wctx.fillStyle = '#ffffff';
  wctx.fillRect(0, 0, W, H);
  wctx.drawImage(cut, 0, 0);
  cut.width = 0; m.width = 0; small.width = 0;
  return { canvas: white, personShare: person / conf.length };
}
