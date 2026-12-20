// Fast checks before a file reaches a converter, so common problems get a clear message
// instead of a stalled engine. Reads only the file's first and last bytes.

export type PrecheckProblem = 'empty' | 'not-word' | 'corrupt' | 'old-word-format';

export function precheckWord(bytes: Uint8Array, name: string): PrecheckProblem | null {
  if (bytes.length === 0) return 'empty';
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK": .docx is a zip file
  const isOle = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0; // legacy .doc
  if (isOle) return name.toLowerCase().endsWith('.doc') ? null : 'old-word-format';
  if (!isZip) return 'not-word';
  // A complete zip ends with an "end of central directory" record (PK 05 06) in the last 64 KB.
  const tail = bytes.subarray(Math.max(0, bytes.length - 65557));
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) return null;
  }
  return 'corrupt';
}
