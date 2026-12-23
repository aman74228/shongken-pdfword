// Reads and writes the few bytes of an image file we care about, without decoding the picture:
// file type, pixel size, DPI and EXIF rotation. Also writes DPI and pads a file to a minimum size.
// Pure functions on Uint8Array so they run the same in the browser and in Node tests.

export type FileKind = 'jpg' | 'png' | 'webp' | 'gif' | 'heic' | 'bmp' | 'pdf' | 'unknown';

export interface ImageFacts {
  kind: FileKind;
  bytes: number;
  width?: number;
  height?: number;
  /** Dots per inch written in the file, if any. */
  dpi?: number;
  /** EXIF orientation 1–8, if any. 5–8 mean the picture is shown turned by 90°. */
  orientation?: number;
}

export function sniff(b: Uint8Array): FileKind {
  const s = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
  if (s(0, 3) === 'GIF') return 'gif';
  if (s(0, 4) === '%PDF') return 'pdf';
  if (s(0, 2) === 'BM') return 'bmp';
  if (s(4, 4) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1|heim|heis)$/.test(s(8, 4))) return 'heic';
  return 'unknown';
}

const u16 = (b: Uint8Array, i: number, le = false) => (le ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
const u32 = (b: Uint8Array, i: number, le = false) =>
  (le ? (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)) + b[i + 3] * 2 ** 24 : b[i] * 2 ** 24 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3])) >>> 0;

export function readFacts(b: Uint8Array): ImageFacts {
  const kind = sniff(b);
  const facts: ImageFacts = { kind, bytes: b.length };
  try {
    if (kind === 'jpg') Object.assign(facts, readJpeg(b));
    else if (kind === 'png') Object.assign(facts, readPng(b));
  } catch {
    // A damaged header: keep what we know.
  }
  return facts;
}

// ------------------------------------------------------------------ JPEG

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(b: Uint8Array) {
  const out: Partial<ImageFacts> = {};
  let exifDpi: number | undefined;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue; }
    if (m === 0xd9 || m === 0xda) break;
    const len = u16(b, i + 2);
    const seg = i + 4;
    if (m === 0xe0 && String.fromCharCode(...b.subarray(seg, seg + 5)) === 'JFIF\0') {
      const units = b[seg + 7];
      const x = u16(b, seg + 8);
      if (units === 1 && x > 1) out.dpi = x;
      else if (units === 2 && x > 1) out.dpi = Math.round(x * 2.54);
    } else if (m === 0xe1 && String.fromCharCode(...b.subarray(seg, seg + 6)) === 'Exif\0\0') {
      const ex = readExif(b, seg + 6, len - 8);
      if (ex.orientation) out.orientation = ex.orientation;
      exifDpi = ex.dpi;
    } else if (SOF.has(m)) {
      out.height = u16(b, seg + 1);
      out.width = u16(b, seg + 3);
    }
    i = seg + len - 2;
  }
  if (out.dpi === undefined && exifDpi) out.dpi = exifDpi;
  return out;
}

function readExif(b: Uint8Array, t: number, _len: number) {
  const le = b[t] === 0x49; // "II"
  const ifd = t + u32(b, t + 4, le);
  const n = u16(b, ifd, le);
  const out: { orientation?: number; dpi?: number } = {};
  let unit = 2;
  let xres: number | undefined;
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    const tag = u16(b, e, le);
    if (tag === 0x0112) out.orientation = u16(b, e + 8, le);
    else if (tag === 0x0128) unit = u16(b, e + 8, le);
    else if (tag === 0x011a) {
      const off = t + u32(b, e + 8, le);
      const den = u32(b, off + 4, le);
      if (den) xres = u32(b, off, le) / den;
    }
  }
  if (xres && xres > 1) out.dpi = Math.round(unit === 3 ? xres * 2.54 : xres);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Writes the DPI into the JFIF header, adding one if the file has none. */
export function setJpegDpi(b: Uint8Array, dpi: number): Uint8Array {
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  if (b[2] === 0xff && b[3] === 0xe0 && String.fromCharCode(...b.subarray(6, 11)) === 'JFIF\0') {
    const out = b.slice();
    out[13] = 1;
    out[14] = d >> 8; out[15] = d & 255;
    out[16] = d >> 8; out[17] = d & 255;
    return out;
  }
  const app0 = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, d >> 8, d & 255, d >> 8, d & 255, 0, 0]);
  return concat(b.subarray(0, 2), app0, b.subarray(2));
}

/**
 * Makes a JPEG exactly `target` bytes long by adding comment segments after the header.
 * Comments are ignored by every decoder, so the picture does not change.
 */
export function padJpeg(b: Uint8Array, target: number): Uint8Array {
  let extra = target - b.length;
  if (extra <= 0) return b;
  if (extra < 4) extra = 4; // the smallest comment segment
  // After SOI and the JFIF header, so JFIF stays first.
  let at = 2;
  if (b[2] === 0xff && b[3] === 0xe0) at = 4 + u16(b, 4);
  const segs: Uint8Array[] = [];
  while (extra > 0) {
    let size = Math.min(extra, 65537); // marker (2) + length (2) + up to 65533 bytes
    if (extra - size > 0 && extra - size < 4) size -= 4; // leave room for a last segment
    const seg = new Uint8Array(size).fill(0x20);
    seg[0] = 0xff; seg[1] = 0xfe;
    seg[2] = (size - 2) >> 8; seg[3] = (size - 2) & 255;
    segs.push(seg);
    extra -= size;
  }
  return concat(b.subarray(0, at), ...segs, b.subarray(at));
}

// ------------------------------------------------------------------ PNG

function readPng(b: Uint8Array) {
  const out: Partial<ImageFacts> = { width: u32(b, 16), height: u32(b, 20) };
  let i = 8;
  while (i + 12 <= b.length) {
    const len = u32(b, i);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (type === 'pHYs' && b[i + 16] === 1) out.dpi = Math.round(u32(b, i + 8) * 0.0254);
    if (type === 'IDAT' || type === 'IEND') break;
    i += 12 + len;
  }
  return out;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(d: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let k = 0; k < 4; k++) out[4 + k] = type.charCodeAt(k);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Writes the DPI as a pHYs chunk, replacing any old one. */
export function setPngDpi(b: Uint8Array, dpi: number): Uint8Array {
  const ppm = Math.round(dpi / 0.0254);
  const data = new Uint8Array(9);
  const v = new DataView(data.buffer);
  v.setUint32(0, ppm); v.setUint32(4, ppm); data[8] = 1;
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const len = u32(b, i);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    const whole = b.subarray(i, i + 12 + len);
    if (type !== 'pHYs') parts.push(whole);
    if (type === 'IHDR') parts.push(chunk('pHYs', data));
    i += 12 + len;
  }
  return concat(...parts);
}

/** Makes a PNG at least `target` bytes long with a text chunk before the end. */
export function padPng(b: Uint8Array, target: number): Uint8Array {
  const extra = target - b.length;
  if (extra <= 0) return b;
  const text = new Uint8Array(Math.max(9, extra - 12)).fill(0x20);
  text.set([0x43, 0x6f, 0x6d, 0x6d, 0x65, 0x6e, 0x74, 0]); // "Comment\0"
  const end = b.length - 12; // IEND is always last and 12 bytes long
  return concat(b.subarray(0, end), chunk('tEXt', text), b.subarray(end));
}
