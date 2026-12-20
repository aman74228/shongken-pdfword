// Main engine: LibreOffice compiled to WebAssembly. Runs in its own Web Worker.

import { fetchParts, gunzip, isCached, type SplitFile } from './fetch-parts';

export interface LoManifest { version: string; files: { wasm: SplitFile; data: SplitFile } }
export interface LoadProgress {
  stage: 'download' | 'unpack' | 'start';
  loaded: number;
  total: number;
  fromCache: boolean;
  /** During 'start': the engine's own step, e.g. 'compile', 'filesystem', 'lok-init'. */
  step?: string;
}

/** Starting the engine can be slow on phones (compiling 147 MB of code), so it gets its own limit. */
const START_TIMEOUT_MS = 180_000;

const FONT_FILES = [
  'NotoSansDevanagari-Regular.ttf',
  'NotoSansDevanagari-Bold.ttf',
  'NotoSansGujarati-Regular.ttf',
  'NotoSansGujarati-Bold.ttf',
];

let nextId = 1;



export class LibreOfficeEngine {
  private worker: Worker | null = null;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void; onProgress?: (p: any) => void }>();
  manifest: LoManifest | null = null;
  /** dead: the worker was stopped after a stall and must be loaded again (fast: files are cached). */
  dead = false;
  constructor(private engineDir: string, private fontDir: string, private timeoutMs = 120_000) {}

  async getManifest(): Promise<LoManifest> {
    if (!this.manifest) {
      const res = await fetch(new URL('manifest.json', this.engineDir));
      if (!res.ok) throw new Error('Could not read the engine manifest');
      this.manifest = await res.json();
    }
    return this.manifest!;
  }

  async downloadSize(): Promise<number> {
    const m = await this.getManifest();
    return m.files.wasm.bytes + m.files.data.bytes;
  }

  async cached(): Promise<boolean> {
    const m = await this.getManifest();
    return isCached(this.engineDir, [m.files.wasm, m.files.data]);
  }

  /** The last start-up step the engine reported, and when. Tells a slow start from a crash. */
  lastStep: { step: string; atMs: number } | null = null;

  private call<T>(
    msg: Record<string, unknown>,
    transfer: Transferable[] = [],
    onProgress?: (p: any) => void,
    timeoutMs = this.timeoutMs,
  ): Promise<T> {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      if (!this.worker) return reject(new Error('Converter not loaded'));
      const timer = setTimeout(() => {
        // LibreOffice can stall on some broken files instead of reporting an error.
        // Stop the worker so the next file starts from a clean engine.
        this.pending.delete(id);
        this.destroy();
        this.dead = true;
        reject(new Error('The converter stopped responding'));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
        onProgress,
      });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  }

  async load(onProgress: (p: LoadProgress) => void, withFonts = true, signal?: AbortSignal): Promise<{ timings: Record<string, number> }> {
    const t0 = performance.now();
    const m = await this.getManifest();
    const total = m.files.wasm.bytes + m.files.data.bytes;
    let loaded = 0;
    let anyNetwork = false;
    const tick = (d: number, fromCache: boolean) => {
      loaded += d;
      if (!fromCache) anyNetwork = true;
      onProgress({ stage: 'download', loaded, total, fromCache: !anyNetwork });
    };
    const [wasmGz, dataGz] = await Promise.all([
      fetchParts(this.engineDir, m.files.wasm, tick, signal),
      fetchParts(this.engineDir, m.files.data, tick, signal),
    ]);
    const t1 = performance.now();
    onProgress({ stage: 'unpack', loaded: total, total, fromCache: !anyNetwork });
    const [wasm, data] = await Promise.all([gunzip(wasmGz, 'application/wasm'), gunzip(dataGz, 'application/octet-stream')]);
    const wasmUrl = URL.createObjectURL(wasm);
    const dataUrl = URL.createObjectURL(data);
    const t2 = performance.now();

    const extraFonts: { name: string; data: ArrayBuffer }[] = [];
    if (withFonts) {
      for (const name of FONT_FILES) {
        const r = await fetch(new URL(name, this.fontDir));
        if (r.ok) extraFonts.push({ name, data: await r.arrayBuffer() });
      }
    }

    if (signal?.aborted) {
      URL.revokeObjectURL(wasmUrl); URL.revokeObjectURL(dataUrl);
      throw new DOMException('Cancelled', 'AbortError');
    }
    onProgress({ stage: 'start', loaded: total, total, fromCache: !anyNetwork });
    this.dead = false;
    // The engine must sit inside the cross-origin isolated folder (/word-to-pdf/), or its
    // worker scripts arrive without the isolation header and the browser refuses them.
    this.worker = new Worker(new URL('lo-worker.js', this.engineDir));
    await new Promise<void>((resolve, reject) => {
      const w = this.worker!;
      w.onerror = (e) => reject(new Error(e.message || 'The converter could not start'));
      w.onmessage = (e) => {
        if (e.data?.type === 'loaded') resolve();
      };
    });
    this.worker.onmessage = (e) => {
      const d = e.data;
      const p = this.pending.get(d.id);
      if (!p) return;
      if (d.type === 'progress') p.onProgress?.(d.progress);
      else if (d.type === 'error') {
        this.pending.delete(d.id);
        p.reject(new Error(d.error));
      } else {
        this.pending.delete(d.id);
        p.resolve(d);
      }
    };
    this.worker.onerror = (e) => {
      for (const [, p] of this.pending) p.reject(new Error(e.message || 'The converter stopped'));
      this.pending.clear();
    };
    await this.call(
      {
        type: 'init',
        sofficeJs: new URL('soffice.js', this.engineDir).href,
        sofficeWorkerJs: new URL('soffice.worker.js', this.engineDir).href,
        sofficeWasm: wasmUrl,
        sofficeData: dataUrl,
        extraFonts,
      },
      extraFonts.map((f) => f.data),
      (p: { phase?: string }) => {
        if (!p?.phase) return;
        this.lastStep = { step: p.phase, atMs: performance.now() - t2 };
        onProgress({ stage: 'start', loaded: total, total, fromCache: !anyNetwork, step: p.phase });
      },
      START_TIMEOUT_MS,
    );
    // The engine has read both files; let the browser free the 250 MB of unpacked copies.
    URL.revokeObjectURL(wasmUrl); URL.revokeObjectURL(dataUrl);
    const t3 = performance.now();
    return { timings: { download: t1 - t0, unpack: t2 - t1, start: t3 - t2, total: t3 - t0 } };
  }

  async convert(input: Uint8Array, ext: string, password?: string, onProgress?: (percent: number) => void): Promise<Uint8Array> {
    const copy = input.slice();
    const r = await this.call<{ data: Uint8Array }>(
      { type: 'convert', inputData: copy, inputExt: ext, outputFormat: 'pdf', password },
      [copy.buffer],
      (p: { percent?: number }) => { if (typeof p?.percent === 'number') onProgress?.(p.percent); },
    );
    return r.data;
  }

  async memoryBytes(): Promise<number> {
    const r = await this.call<{ bytes: number }>({ type: 'memInfo' });
    return r.bytes;
  }

  destroy() {
    this.worker?.terminate();
    this.worker = null;
    // Anything still waiting on the old worker will never hear back: fail it now.
    for (const [, p] of this.pending) p.reject(new Error('The converter was stopped'));
    this.pending.clear();
  }
}
