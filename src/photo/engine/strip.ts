// Name and date strip at the bottom of a photo, only for notices that ask for it (and custom
// size). The photo above the strip is not changed. Nothing typed here is stored.
export const STRIP_SHARE = 0.2; // the strip takes the bottom 20% of the photo

/** "21/12/2026", the way Indian notices write dates. */
export function stripDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export function stripLines(name: string, isoDate: string): string[] {
  return [name.trim().replace(/\s+/g, ' '), stripDate(isoDate)].filter(Boolean);
}

/** Draws the strip on a canvas of W × H (the whole photo). */
export function drawStrip(ctx: CanvasRenderingContext2D, W: number, H: number, lines: string[], share = STRIP_SHARE) {
  if (!lines.length) return;
  const h = Math.round(H * share), top = H - h;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, top, W, h);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = h / lines.length;
  lines.forEach((t, i) => {
    let size = Math.floor(lineH * 0.62);
    ctx.font = `700 ${size}px Arial, Helvetica, sans-serif`;
    while (size > 6 && ctx.measureText(t).width > W * 0.92) { size--; ctx.font = `700 ${size}px Arial, Helvetica, sans-serif`; }
    ctx.fillText(t, W / 2, top + lineH * (i + 0.5));
  });
  ctx.restore();
}
