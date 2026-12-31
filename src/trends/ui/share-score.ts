// "Share my score": draws a picture of the score in the visitor's browser. It is shared through
// the phone's own share sheet where the browser offers it, otherwise downloaded. Nothing is uploaded.
export interface ShareData { points: number; rounds: number; week: string; url: string }

async function draw(d: ShareData): Promise<Blob | null> {
  const W = 1200, H = 630, S = 2;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const g = cv.getContext('2d')!;
  g.scale(S, S);
  await document.fonts?.ready;
  const font = (w: number, px: number) => `${w} ${px}px Inter, system-ui, sans-serif`;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#E9E9E7'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  g.textBaseline = 'top';
  g.fillStyle = '#191919'; g.font = font(600, 28); g.fillText('Shongken Trends', 72, 64);
  g.fillStyle = '#6B6B6B'; g.font = font(400, 28); g.fillText('Which got more attention?', 72, 108);
  g.fillStyle = '#191919'; g.font = font(600, 200);
  const big = `${d.points}`;
  g.fillText(big, 64, 180);
  const bw = g.measureText(big).width;
  g.fillStyle = '#6E3BEA'; g.font = font(600, 72); g.fillText(`/ ${d.rounds}`, 64 + bw + 24, 290);
  g.fillStyle = '#191919'; g.font = font(400, 30);
  g.fillText(`Guessing views on Wikipedia in India, week to ${d.week}.`, 72, 430);
  g.fillStyle = '#6B6B6B'; g.font = font(400, 24); g.fillText(d.url, 72, 540);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}

/** Returns what happened, for the status line. */
export async function shareScore(d: ShareData): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  const blob = await draw(d);
  if (!blob) return 'failed';
  const file = new File([blob], 'shongken-trends-score.png', { type: 'image/png' });
  const text = `I got ${d.points} out of ${d.rounds} on Which got more attention? from Shongken Trends.`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text, url: d.url }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'downloaded';
}
