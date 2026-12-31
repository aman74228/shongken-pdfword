// Shared maths for the line charts: a nice top value and the line's path, with gaps where a day
// has no number (the topic was below the list's cut-off that day).
/** A top value that splits into 4 round steps (0, 1.5L, 3L, 4.5L, 6L). */
export function niceMax(max: number): number {
  if (max <= 0) return 4;
  const step = max / 4;
  const pow = 10 ** Math.floor(Math.log10(step));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pow >= step) return 4 * m * pow;
  return 40 * pow;
}

/** SVG path in a w × h box; null values break the line. A lone point becomes a short tick. */
export function linePath(values: (number | null)[], w: number, h: number, top: number): string {
  const n = values.length;
  const x = (i: number) => (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => h - (v / top) * h;
  let d = '';
  let open = false;
  values.forEach((v, i) => {
    if (v == null) { open = false; return; }
    const lone = !open && (values[i + 1] == null);
    d += `${open ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
    if (lone) d += `h0.01`;
    open = true;
  });
  return d;
}

const short = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
/** Axis numbers: 12K, 3.5L (lakh) in Indian compact form. */
export const axisNum = (n: number) => short.format(n);
