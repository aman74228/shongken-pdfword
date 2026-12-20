/** Restart the fold pill's CSS animation, optionally in the other direction. */
export function replayFold(fold: HTMLElement, dir?: 'word' | 'pdf') {
  if (dir) fold.dataset.dir = dir;
  for (const el of fold.querySelectorAll<HTMLElement>('.page, .flap')) {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    el.style.animationDelay = '0s';
  }
}
