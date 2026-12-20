// Inline worker: built into this script as a blob, so it inherits the page's cross-origin
// isolation instead of being refused as an outside file.
import QuickWorker from './quick.worker.ts?worker&inline';

let nextId = 1;
const TIMEOUT_MS = 120_000;

export class QuickEngine {
  private worker: Worker | null = null;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  constructor(private wasmUrl: string) {}

  private call<T>(msg: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      if (!this.worker) return reject(new Error('Quick converter not loaded'));
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Quick converter took too long'));
      }, TIMEOUT_MS);
      this.pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  }

  async load(): Promise<number> {
    const t0 = performance.now();
    this.worker = new QuickWorker();
    this.worker.onmessage = (e) => {
      const p = this.pending.get(e.data.id);
      if (!p) return;
      this.pending.delete(e.data.id);
      if (e.data.type === 'error') p.reject(new Error(e.data.error));
      else p.resolve(e.data);
    };
    this.worker.onerror = (e) => {
      for (const [, p] of this.pending) p.reject(new Error(e.message || 'The quick converter stopped'));
      this.pending.clear();
    };
    await this.call({ type: 'init', wasmUrl: this.wasmUrl });
    return performance.now() - t0;
  }

  async convert(input: Uint8Array): Promise<{ pdf: Uint8Array; memBytes: number }> {
    const copy = input.slice();
    const r = await this.call<{ data: Uint8Array; memBytes: number }>({ type: 'convert', input: copy }, [copy.buffer]);
    return { pdf: r.data, memBytes: r.memBytes };
  }

  destroy() {
    this.worker?.terminate();
    this.worker = null;
  }
}
