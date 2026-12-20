// Opens a password-locked .docx on this device, so the converter gets an ordinary .docx.
// Word (2010 and later) locks files with "agile encryption" (ECMA-376): the real file is
// AES-encrypted inside a compound file container. This uses the browser's own WebCrypto.
// The password and the file never leave the device.

export class DecryptError extends Error {
  constructor(public reason: 'wrong-password' | 'unsupported' | 'damaged') { super(reason); }
}

// ---- Compound file (OLE) reader: just enough to read two streams -----------------------
function readCfbStreams(bytes: Uint8Array, wanted: string[]): Map<string, Uint8Array> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const secSize = 1 << dv.getUint16(0x1e, true);
  const miniSize = 1 << dv.getUint16(0x20, true);
  const firstDir = dv.getUint32(0x30, true);
  const cutoff = dv.getUint32(0x38, true);
  const firstMiniFat = dv.getUint32(0x3c, true);
  let difatNext = dv.getUint32(0x44, true);
  const sectorOff = (s: number) => (s + 1) * secSize;

  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const s = dv.getUint32(0x4c + i * 4, true);
    if (s < 0xfffffffa) fatSectors.push(s);
  }
  while (difatNext < 0xfffffffa) {
    const o = sectorOff(difatNext);
    for (let i = 0; i < secSize / 4 - 1; i++) {
      const s = dv.getUint32(o + i * 4, true);
      if (s < 0xfffffffa) fatSectors.push(s);
    }
    difatNext = dv.getUint32(o + secSize - 4, true);
  }
  const fat: number[] = [];
  for (const s of fatSectors) for (let i = 0; i < secSize / 4; i++) fat.push(dv.getUint32(sectorOff(s) + i * 4, true));

  const chain = (start: number, table: number[]) => {
    const out: number[] = [];
    for (let s = start, guard = 0; s < 0xfffffffa && guard < table.length + 1; s = table[s], guard++) out.push(s);
    return out;
  };
  const readChain = (start: number) => {
    const c = chain(start, fat);
    const buf = new Uint8Array(c.length * secSize);
    c.forEach((s, i) => buf.set(bytes.subarray(sectorOff(s), sectorOff(s) + secSize), i * secSize));
    return buf;
  };

  const dir = readChain(firstDir);
  const ddv = new DataView(dir.buffer);
  const entries: { name: string; start: number; size: number }[] = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const len = ddv.getUint16(o + 64, true);
    let name = '';
    for (let i = 0; i < Math.max(0, len / 2 - 1); i++) name += String.fromCharCode(ddv.getUint16(o + i * 2, true));
    entries.push({ name, start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true) });
  }
  const root = entries[0];
  const miniStream = readChain(root.start);
  const miniFatBytes = firstMiniFat < 0xfffffffa ? readChain(firstMiniFat) : new Uint8Array(0);
  const mdv = new DataView(miniFatBytes.buffer);
  const miniFat: number[] = [];
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(mdv.getUint32(i, true));

  const found = new Map<string, Uint8Array>();
  for (const w of wanted) {
    const e = entries.find((x) => x.name === w);
    if (!e) continue;
    if (e.size < cutoff) {
      const c = chain(e.start, miniFat);
      const buf = new Uint8Array(c.length * miniSize);
      c.forEach((s, i) => buf.set(miniStream.subarray(s * miniSize, s * miniSize + miniSize), i * miniSize));
      found.set(w, buf.subarray(0, e.size));
    } else {
      found.set(w, readChain(e.start).subarray(0, e.size));
    }
  }
  return found;
}

// ---- Crypto helpers --------------------------------------------------------------------
const HASHES: Record<string, string> = { SHA512: 'SHA-512', SHA384: 'SHA-384', SHA256: 'SHA-256', SHA1: 'SHA-1' };
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
const buf = (u: Uint8Array) => u.slice().buffer as ArrayBuffer;
const hash = async (alg: string, data: Uint8Array) => new Uint8Array(await crypto.subtle.digest(alg, buf(data)));
const fit = (b: Uint8Array, len: number, pad = 0x36) => {
  if (b.length >= len) return b.slice(0, len);
  const out = new Uint8Array(len).fill(pad); out.set(b); return out;
};

/** AES-CBC without padding. WebCrypto insists on PKCS#7, so we add one valid padding block. */
async function aesCbcDecryptRaw(keyBytes: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', buf(keyBytes), 'AES-CBC', false, ['encrypt', 'decrypt']);
  const last = data.subarray(data.length - 16);
  const padBlock = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: buf(last) }, key, buf(new Uint8Array(16).fill(16)))).subarray(0, 16);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: buf(iv) }, key, buf(concat(data, padBlock))));
}

const BLOCK_VERIFIER_INPUT = new Uint8Array([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]);
const BLOCK_VERIFIER_VALUE = new Uint8Array([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]);
const BLOCK_KEY = new Uint8Array([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]);

export async function decryptDocx(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  let streams: Map<string, Uint8Array>;
  try { streams = readCfbStreams(bytes, ['EncryptionInfo', 'EncryptedPackage']); } catch { throw new DecryptError('damaged'); }
  const info = streams.get('EncryptionInfo');
  const pkg = streams.get('EncryptedPackage');
  if (!info || !pkg) throw new DecryptError('damaged');
  const major = info[0] | (info[1] << 8), minor = info[2] | (info[3] << 8);
  if (!(major === 4 && minor === 4)) throw new DecryptError('unsupported');

  const xml = new DOMParser().parseFromString(new TextDecoder().decode(info.subarray(8)), 'application/xml');
  const keyData = xml.getElementsByTagNameNS('*', 'keyData')[0];
  const ek = xml.getElementsByTagNameNS('*', 'encryptedKey')[0];
  if (!keyData || !ek) throw new DecryptError('damaged');
  const alg = HASHES[ek.getAttribute('hashAlgorithm') ?? ''];
  if (!alg || ek.getAttribute('cipherAlgorithm') !== 'AES') throw new DecryptError('unsupported');

  const spin = Number(ek.getAttribute('spinCount'));
  const keyBytes = Number(ek.getAttribute('keyBits')) / 8;
  const salt = b64(ek.getAttribute('saltValue')!);
  const pw = new Uint8Array(password.length * 2);
  for (let i = 0; i < password.length; i++) { const c = password.charCodeAt(i); pw[i * 2] = c & 0xff; pw[i * 2 + 1] = c >> 8; }

  // The password is hashed spinCount times (usually 100,000) to slow down guessing.
  let h = await hash(alg, concat(salt, pw));
  for (let i = 0; i < spin; i++) h = await hash(alg, concat(u32(i), h));
  const derive = async (block: Uint8Array) => fit(await hash(alg, concat(h, block)), keyBytes);

  const verifierInput = await aesCbcDecryptRaw(await derive(BLOCK_VERIFIER_INPUT), salt, b64(ek.getAttribute('encryptedVerifierHashInput')!));
  const verifierValue = await aesCbcDecryptRaw(await derive(BLOCK_VERIFIER_VALUE), salt, b64(ek.getAttribute('encryptedVerifierHashValue')!));
  const expected = await hash(alg, verifierInput.subarray(0, Number(ek.getAttribute('saltSize') || 16)));
  if (!expected.every((b, i) => b === verifierValue[i])) throw new DecryptError('wrong-password');

  const secret = (await aesCbcDecryptRaw(await derive(BLOCK_KEY), salt, b64(ek.getAttribute('encryptedKeyValue')!))).subarray(0, keyBytes);

  const kdAlg = HASHES[keyData.getAttribute('hashAlgorithm') ?? ''] ?? alg;
  const kdSalt = b64(keyData.getAttribute('saltValue')!);
  const blockSize = Number(keyData.getAttribute('blockSize') || 16);
  const size = Number(new DataView(pkg.buffer, pkg.byteOffset, 8).getBigUint64(0, true));
  const body = pkg.subarray(8);
  const out = new Uint8Array(body.length);
  const SEG = 4096;
  for (let i = 0, o = 0; o < body.length; i++, o += SEG) {
    const iv = fit(await hash(kdAlg, concat(kdSalt, u32(i))), blockSize);
    const seg = body.subarray(o, Math.min(o + SEG, body.length));
    out.set(await aesCbcDecryptRaw(secret, iv, seg), o);
  }
  return out.subarray(0, size);
}
