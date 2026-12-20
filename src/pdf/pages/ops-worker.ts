// Page tools that rewrite PDFs (merge, split, rotate, reorder, pictures to PDF), run off the main
// thread with pdf-lib (MIT). Files come in and go out as bytes; nothing is sent anywhere.
import { PDFDocument, degrees, PageSizes } from 'pdf-lib';

export type OpRequest =
  | { op: 'merge'; files: ArrayBuffer[] }
  | { op: 'extract'; file: ArrayBuffer; groups: number[][] }
  | { op: 'organize'; file: ArrayBuffer; pages: { index: number; rotate: number }[] }
  | { op: 'images'; images: { data: ArrayBuffer; type: 'jpg' | 'png'; w: number; h: number }[]; size: 'fit' | 'a4' | 'letter'; margin: number };

export type OpResult = { ok: true; files: ArrayBuffer[] } | { ok: false; problem: 'locked' | 'corrupt' | 'out-of-memory' | 'failed'; message?: string };

async function load(bytes: ArrayBuffer) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const name = (e as Error)?.constructor?.name ?? '';
    if (/Encrypted/i.test(name) || /encrypted/i.test(String((e as Error)?.message))) throw Object.assign(new Error('locked'), { problem: 'locked' });
    throw Object.assign(new Error('corrupt'), { problem: 'corrupt' });
  }
}

async function save(doc: PDFDocument): Promise<ArrayBuffer> {
  doc.setProducer('Shongken PDF');
  const u8 = await doc.save({ useObjectStreams: true });
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

async function run(req: OpRequest): Promise<ArrayBuffer[]> {
  switch (req.op) {
    case 'merge': {
      const out = await PDFDocument.create();
      for (const f of req.files) {
        const src = await load(f);
        for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
      }
      return [await save(out)];
    }
    case 'extract': {
      const src = await load(req.file);
      const results: ArrayBuffer[] = [];
      for (const g of req.groups) {
        const out = await PDFDocument.create();
        for (const p of await out.copyPages(src, g)) out.addPage(p);
        results.push(await save(out));
      }
      return results;
    }
    case 'organize': {
      const src = await load(req.file);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, req.pages.map((p) => p.index));
      copied.forEach((page, k) => {
        const turn = req.pages[k].rotate;
        if (turn) page.setRotation(degrees((((page.getRotation().angle + turn) % 360) + 360) % 360));
        out.addPage(page);
      });
      return [await save(out)];
    }
    case 'images': {
      const out = await PDFDocument.create();
      const m = req.margin;
      for (const im of req.images) {
        const img = im.type === 'jpg' ? await out.embedJpg(im.data) : await out.embedPng(im.data);
        // Pictures are placed at 96 dots per inch, the way they look on screen.
        const iw = (im.w * 72) / 96, ih = (im.h * 72) / 96;
        let pw: number, ph: number;
        if (req.size === 'fit') { pw = iw + 2 * m; ph = ih + 2 * m; }
        else {
          const [a, b] = req.size === 'a4' ? PageSizes.A4 : PageSizes.Letter;
          [pw, ph] = iw > ih ? [b, a] : [a, b];
        }
        const page = out.addPage([pw, ph]);
        const scale = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih, req.size === 'fit' ? 1 : Infinity);
        const w = iw * scale, h = ih * scale;
        page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      return [await save(out)];
    }
  }
}

self.onmessage = async (e: MessageEvent<OpRequest>) => {
  try {
    const files = await run(e.data);
    (self as unknown as Worker).postMessage({ ok: true, files } satisfies OpResult, files);
  } catch (err) {
    const p = (err as { problem?: 'locked' | 'corrupt' }).problem;
    const memory = err instanceof RangeError || /memory|allocation/i.test(String((err as Error)?.message));
    (self as unknown as Worker).postMessage({ ok: false, problem: p ?? (memory ? 'out-of-memory' : 'failed'), message: String((err as Error)?.message ?? err) } satisfies OpResult);
  }
};
