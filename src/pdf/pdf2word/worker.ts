// Rebuilds the document and writes the .docx off the main thread.
import { layout } from './layout';
import { buildDocx } from './build';
import type { NoteKey, RawDoc } from './types';

self.onmessage = async (e: MessageEvent<{ doc: RawDoc; notes: NoteKey[] }>) => {
  try {
    const model = layout(e.data.doc, new Set(e.data.notes));
    const data = await buildDocx(model);
    (self as unknown as Worker).postMessage({ ok: true, data, notes: [...model.notes] }, [data]);
  } catch (err) {
    const memory = err instanceof RangeError || /memory|allocation/i.test(String((err as Error)?.message));
    (self as unknown as Worker).postMessage({ ok: false, memory, message: String((err as Error)?.message ?? err) });
  }
};
