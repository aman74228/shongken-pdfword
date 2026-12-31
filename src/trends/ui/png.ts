// "Download chart (PNG)": draws the chart into a canvas in the visitor's browser and saves it,
// stamped with the source. Nothing is sent anywhere.
interface ChartData { title: string; measure: string; points: { date: string; value: number | null }[]; stamp: string; url: string; file: string }
import { niceMax, axisNum } from './chart';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const label = (iso: string) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };

export async function drawChartPng(c: ChartData) {
  const W = 1200, H = 675, S = 2;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const g = cv.getContext('2d')!;
  g.scale(S, S);
  await document.fonts?.ready;
  const font = (w: number, px: number) => `${w} ${px}px Inter, system-ui, sans-serif`;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);

  g.fillStyle = '#191919'; g.font = font(600, 40); g.textBaseline = 'top';
  let title = c.title;
  while (g.measureText(title).width > W - 128 && title.length > 4) title = `${title.slice(0, -2)}…`;
  g.fillText(title, 64, 56);
  g.fillStyle = '#6B6B6B'; g.font = font(400, 22);
  g.fillText(c.measure, 64, 108);

  const L = 128, R = W - 64, T = 170, B = H - 120;
  const vals = c.points.map((p) => p.value);
  const top = niceMax(Math.max(0, ...vals.map((v) => v ?? 0)));
  g.font = font(400, 18); g.textBaseline = 'middle'; g.textAlign = 'right';
  for (let k = 0; k <= 4; k++) {
    const y = B - ((B - T) * k) / 4;
    g.strokeStyle = '#E9E9E7'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke();
    g.fillStyle = '#6B6B6B'; g.fillText(axisNum((top * k) / 4), L - 16, y);
  }
  const n = vals.length;
  const x = (i: number) => (n <= 1 ? (L + R) / 2 : L + ((R - L) * i) / (n - 1));
  const y = (v: number) => B - ((B - T) * v) / top;
  g.textAlign = 'center'; g.textBaseline = 'top';
  const step = Math.max(1, Math.round((n - 1) / 5));
  for (let i = 0; i < n - 1; i += step) if (n - 1 - i >= step * 0.6) g.fillText(label(c.points[i].date), x(i), B + 14);
  g.textAlign = 'right'; g.fillText(label(c.points[n - 1].date), x(n - 1), B + 14);

  g.strokeStyle = '#6E3BEA'; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  let open = false;
  vals.forEach((v, i) => {
    if (v == null) { open = false; return; }
    if (open) g.lineTo(x(i), y(v)); else { g.moveTo(x(i), y(v)); g.lineTo(x(i) + 0.01, y(v)); }
    open = true;
  });
  g.stroke();

  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#191919'; g.font = font(500, 18); g.fillText(c.stamp, 64, H - 48);
  g.fillStyle = '#6B6B6B'; g.font = font(400, 16); g.fillText(c.url, 64, H - 22);

  cv.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = c.file;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}
