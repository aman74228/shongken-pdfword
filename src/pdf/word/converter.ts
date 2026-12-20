// One LibreOffice engine for the page: loads once, converts files one at a time,
// and turns engine failures into problems we can explain to people.

import { LibreOfficeEngine, type LoadProgress } from '../../lib/engines/libreoffice';

export type EngineProblem = 'unsupported-browser' | 'offline' | 'out-of-memory' | 'stalled' | 'locked' | 'wrong-password' | 'failed' | 'cancelled';

export class ConvertError extends Error {
  constructor(public problem: EngineProblem, detail?: string) { super(detail || problem); }
}

const ENGINE_VERSION = '2.3.1';

export function supportCheck(): string | null {
  if (typeof WebAssembly !== 'object') return 'WebAssembly';
  if (typeof Worker !== 'function') return 'Web Workers';
  if (typeof DecompressionStream !== 'function') return 'DecompressionStream';
  if (!self.crossOriginIsolated) return 'cross-origin isolation';
  return null;
}

/** Phones and data saver get asked before the first big download. */
export function shouldAskBeforeDownload(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (c?.saveData) return true;
  return matchMedia('(pointer: coarse)').matches && matchMedia('(max-width: 1024px)').matches;
}

function classify(e: unknown, signal?: AbortSignal): ConvertError {
  if (e instanceof ConvertError) return e;
  if (signal?.aborted) return new ConvertError('cancelled');
  const msg = e instanceof Error ? e.message : String(e);
  if (/stopped responding/i.test(msg)) return new ConvertError('stalled', msg);
  if (/memory|out of bounds|allocation|RangeError/i.test(msg)) return new ConvertError('out-of-memory', msg);
  if (/password/i.test(msg)) return new ConvertError('wrong-password', msg);
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(msg) && !navigator.onLine) return new ConvertError('offline', msg);
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return new ConvertError('offline', msg);
  return new ConvertError('failed', msg);
}

export class WordConverter {
  private engine: LibreOfficeEngine;
  private ready: Promise<void> | null = null;
  private abort: AbortController | null = null;

  constructor(engineBase: string, fontBase: string) {
    this.engine = new LibreOfficeEngine(new URL(`${engineBase}libreoffice/${ENGINE_VERSION}/`, location.href).href, new URL(fontBase, location.href).href, 120_000);
  }

  downloadSize() { return this.engine.downloadSize(); }
  isCached() { return this.engine.cached().catch(() => false); }
  get loaded() { return this.ready !== null && !this.engine.dead; }

  /** Loads the engine once. Later calls reuse it; after a stall or cancel it starts again from the cache. */
  load(onProgress: (p: LoadProgress) => void): Promise<void> {
    if (this.engine.dead) this.ready = null;
    if (!this.ready) {
      const unsupported = supportCheck();
      if (unsupported) return Promise.reject(new ConvertError('unsupported-browser', unsupported));
      this.abort = new AbortController();
      const signal = this.abort.signal;
      this.ready = this.engine.load(onProgress, true, signal).then(
        () => undefined,
        (e) => { this.ready = null; this.engine.destroy(); throw classify(e, signal); },
      );
    }
    return this.ready;
  }

  async convert(bytes: Uint8Array, ext: string, password?: string, onProgress?: (percent: number) => void): Promise<Uint8Array> {
    try {
      const out = await this.engine.convert(bytes, ext, password, onProgress);
      if (!out || out.length < 100) throw new ConvertError('failed', 'empty output');
      return out;
    } catch (e) {
      if (this.cancelling) throw new ConvertError('cancelled');
      const err = classify(e);
      // After a stall or memory failure the engine is not trustworthy: start a fresh one next time.
      if (err.problem === 'stalled' || err.problem === 'out-of-memory') this.reset();
      throw err;
    }
  }

  private cancelling = false;
  /** Stops whatever is running. The engine reloads from the cache next time, in a few seconds. */
  cancel() {
    this.cancelling = true;
    this.abort?.abort();
    this.reset();
    setTimeout(() => (this.cancelling = false), 0);
  }

  private reset() {
    this.engine.destroy();
    this.engine.dead = true;
    this.ready = null;
  }
}
