// Signature cleanup: removes shadows and paper colour and leaves dark ink on white.
// Works on raw RGBA pixels so it runs the same in the browser and in tests.
// It only changes brightness per pixel; it never redraws or retouches the strokes.

export interface CleanOptions {
  /** 0 to 1. Higher removes more faint marks (and more faint ink). Default 0.5. */
  strength?: number;
}

/** Brightness 0–255 of every pixel. */
export function luminance(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
  }
  return out;
}

/**
 * The paper's brightness at every pixel, estimated from the brightest pixels in small blocks
 * (ink is dark and thin, so each block's bright end is paper). Smooth, so shadows follow it.
 */
export function paperLevel(lum: Float32Array, w: number, h: number): Float32Array {
  const block = Math.max(8, Math.round(Math.max(w, h) / 24));
  const gw = Math.ceil(w / block), gh = Math.ceil(h / block);
  const grid = new Float32Array(gw * gh);
  const hist = new Uint32Array(256);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      hist.fill(0);
      let n = 0;
      for (let y = gy * block; y < Math.min(h, (gy + 1) * block); y++) {
        for (let x = gx * block; x < Math.min(w, (gx + 1) * block); x++) { hist[lum[y * w + x] | 0]++; n++; }
      }
      // 90th percentile: the paper, ignoring a few specks of glare.
      let seen = 0, v = 255;
      for (let k = 0; k < 256; k++) { seen += hist[k]; if (seen >= n * 0.9) { v = k; break; } }
      grid[gy * gw + gx] = v;
    }
  }
  // Blocks that are mostly ink read too dark: lift each block to the brightest neighbour nearby.
  const lifted = new Float32Array(grid.length);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let m = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = gx + dx, y = gy + dy;
        if (x >= 0 && y >= 0 && x < gw && y < gh) m = Math.max(m, grid[y * gw + x]);
      }
      lifted[gy * gw + gx] = m;
    }
  }
  // Smooth the grid, then spread it to full size by bilinear interpolation.
  const smooth = new Float32Array(lifted.length);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = gx + dx, y = gy + dy;
        if (x >= 0 && y >= 0 && x < gw && y < gh) { s += lifted[y * gw + x]; c++; }
      }
      smooth[gy * gw + gx] = s / c;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / block - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / block - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      const a = smooth[y0 * gw + x0] * (1 - tx) + smooth[y0 * gw + x1] * tx;
      const b = smooth[y1 * gw + x0] * (1 - tx) + smooth[y1 * gw + x1] * tx;
      out[y * w + x] = Math.max(1, a * (1 - ty) + b * ty);
    }
  }
  return out;
}

/** Returns a new RGBA image: dark grey-to-black ink on pure white. */
export function cleanSignature(rgba: Uint8ClampedArray, w: number, h: number, opts: CleanOptions = {}): Uint8ClampedArray {
  const strength = Math.min(1, Math.max(0, opts.strength ?? 0.5));
  const lum = luminance(rgba, w, h);
  const paper = paperLevel(lum, w, h);
  // Above `white` counts as paper; below `black` as solid ink; between is the stroke's soft edge.
  const white = 0.88 - strength * 0.1;
  const black = 0.45 - strength * 0.1;
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    const r = lum[i] / paper[i];
    let t = (r - black) / (white - black);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const v = Math.round(255 * t * t * (3 - 2 * t)); // smooth step keeps edges soft
    out[p] = out[p + 1] = out[p + 2] = v;
    out[p + 3] = 255;
  }
  return out;
}

/** The box around the ink, or undefined if the image is blank. */
export function inkBounds(rgba: Uint8ClampedArray, w: number, h: number, below = 160) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4] < below) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? undefined : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
