// Print sheets: several copies of a printed photo (passport, PAN) on one 4 × 6 inch or A4 page,
// at 300 DPI, with thin grey cut lines. Pure layout maths here; drawing happens in the browser.
export type Paper = 'postcard' | 'a4';
export const SHEET_DPI = 300;
const PAPER_MM: Record<Paper, { w: number; h: number; margin: number }> = {
  postcard: { w: 101.6, h: 152.4, margin: 3 }, // 4 × 6 inch, the usual photo-lab print
  a4: { w: 210, h: 297, margin: 10 },
};
const GAP_MM = 3;
export const PAPER_NAMES: Record<Paper, string> = { postcard: '4 × 6 inch', a4: 'A4' };

const px = (mm: number) => Math.round((mm / 25.4) * SHEET_DPI);

export interface SheetLayout {
  paper: Paper;
  width: number; // pixels at 300 DPI
  height: number;
  photo: { width: number; height: number };
  slots: { x: number; y: number }[];
}

/** Fits as many copies as possible, trying the paper both ways round. */
export function sheetLayout(photoMm: { w: number; h: number }, paper: Paper): SheetLayout {
  const p = PAPER_MM[paper];
  const fit = (W: number, H: number) => {
    const cols = Math.floor((W - 2 * p.margin + GAP_MM) / (photoMm.w + GAP_MM));
    const rows = Math.floor((H - 2 * p.margin + GAP_MM) / (photoMm.h + GAP_MM));
    return { W, H, cols: Math.max(0, cols), rows: Math.max(0, rows) };
  };
  const a = fit(p.w, p.h), b = fit(p.h, p.w);
  const best = b.cols * b.rows > a.cols * a.rows ? b : a;
  const usedW = best.cols * photoMm.w + (best.cols - 1) * GAP_MM;
  const usedH = best.rows * photoMm.h + (best.rows - 1) * GAP_MM;
  const x0 = (best.W - usedW) / 2, y0 = (best.H - usedH) / 2; // centred, so cutting is even
  const slots: { x: number; y: number }[] = [];
  for (let r = 0; r < best.rows; r++)
    for (let c = 0; c < best.cols; c++)
      slots.push({ x: px(x0 + c * (photoMm.w + GAP_MM)), y: px(y0 + r * (photoMm.h + GAP_MM)) });
  return { paper, width: px(best.W), height: px(best.H), photo: { width: px(photoMm.w), height: px(photoMm.h) }, slots };
}
