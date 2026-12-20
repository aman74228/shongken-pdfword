// First-page thumbnail and page count of a finished PDF, made with pdf.js on this device.
// Loaded only after a conversion finishes, so it adds nothing to the first page load.
import { url } from '../lib/url';

const PDFJS_VERSION = '4.10.38';

export async function previewPdf(bytes: Uint8Array, workerDir: string, width = 96): Promise<{ pages: number; image: Blob | null }> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = url(`${workerDir}pdfjs/${PDFJS_VERSION}/pdf.worker.min.mjs`);
  const doc = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = (width * 2) / base.width;
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
    const image = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    return { pages: doc.numPages, image };
  } finally {
    void doc.destroy();
  }
}
