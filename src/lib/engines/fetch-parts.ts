// Downloads a file that was split into parts, with real byte progress.
// Parts are kept in the browser's Cache Storage, so the engine downloads only once.
// The parts are gzip files; they are joined and decompressed in the browser.

export interface PartInfo { name: string; bytes: number }
export interface SplitFile { bytes: number; sha256: string; parts: PartInfo[] }

const CACHE_NAME = 'shongken-engines-v1';

async function openCache(): Promise<Cache | null> {
  try {
    return 'caches' in self ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null; // Private mode in some browsers blocks Cache Storage. Still works, just no caching.
  }
}

/** Downloads every part (from cache when possible) and reports progress in bytes. */
export async function fetchParts(
  baseUrl: string,
  file: SplitFile,
  onBytes: (delta: number, fromCache: boolean) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const cache = await openCache();
  const blobs: Blob[] = [];
  for (const part of file.parts) {
    const url = new URL(part.name, baseUrl).href;
    const cached = cache ? await cache.match(url) : undefined;
    if (cached) {
      const b = await cached.blob();
      onBytes(b.size, true);
      blobs.push(b);
      continue;
    }
    const res = await fetch(url, { signal, cache: 'no-store' });
    if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}) for ${part.name}`);
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onBytes(value.length, false);
    }
    if (got !== part.bytes) throw new Error(`Download was cut short for ${part.name}`);
    const b = new Blob(chunks as BlobPart[]);
    if (cache) {
      try {
        await cache.put(url, new Response(b));
      } catch {
        /* Storage full: carry on without caching. */
      }
    }
    blobs.push(b);
  }
  return new Blob(blobs);
}

/** Decompresses a gzip blob into a new blob with the given MIME type. */
export async function gunzip(blob: Blob, type: string): Promise<Blob> {
  const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const out = await new Response(stream).blob();
  return new Blob([out], { type });
}

export async function isCached(baseUrl: string, files: SplitFile[]): Promise<boolean> {
  const cache = await openCache();
  if (!cache) return false;
  for (const f of files) for (const p of f.parts) if (!(await cache.match(new URL(p.name, baseUrl).href))) return false;
  return true;
}
