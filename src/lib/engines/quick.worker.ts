// Light engine ("Quick mode"): docx-to-pdf-wasm, a small Rust converter. Runs in a Web Worker.
import { instantiate, convertWithInstance } from 'docx-to-pdf-wasm';

let mod: WebAssembly.Module | null = null;

self.onmessage = async (e: MessageEvent) => {
  const { id, type } = e.data;
  try {
    if (type === 'init') {
      const res = await fetch(e.data.wasmUrl);
      if (!res.ok) throw new Error('Could not download the quick converter');
      mod = await WebAssembly.compileStreaming(res);
      self.postMessage({ id, type: 'ready' });
    } else if (type === 'convert') {
      if (!mod) throw new Error('Quick converter not ready');
      const instance = await instantiate(mod);
      const pdf = convertWithInstance(instance, e.data.input as Uint8Array);
      const mem = (instance.exports.memory as WebAssembly.Memory).buffer.byteLength;
      self.postMessage({ id, type: 'result', data: pdf, memBytes: mem }, { transfer: [pdf.buffer] });
    }
  } catch (err) {
    self.postMessage({ id, type: 'error', error: err instanceof Error ? err.message : String(err) });
  }
};
