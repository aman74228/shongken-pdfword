// Shared look for the share pictures (UI refresh): white, warm-grey border, near-black Inter,
// one purple accent. Used by make-og.mjs and make-photo-og.mjs.
import { readFileSync } from 'node:fs';
const font = readFileSync('src/brand/fonts/Inter-latin.woff2').toString('base64');
// Aman's logo, shapes copied as they are from public/brand/shongken-logo.svg.
const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="40" height="48" aria-hidden="true">${(readFileSync('public/brand/shongken-logo.svg', 'utf8').match(/<rect\b[^>]*\/>/g) ?? []).join('')}</svg>`;
export const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** title may hold <br>; chips are short labels shown as quiet marks, joined by arrows. */
export const ogHtml = ({ brand, title, sub, chips = [], size = 96 }) => `<!doctype html><html><head><style>
@font-face { font-family: I; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #F7F7F5; font-family: I, sans-serif; padding: 32px; }
.panel { height: 100%; background: #fff; border: 2px solid #E9E9E7; border-radius: 24px; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; position: relative; }
.name { color: #191919; font-weight: 600; font-size: 32px; letter-spacing: -0.02em; display: flex; align-items: center; gap: 14px; }
.name svg { flex: none; display: block; }
h1 { color: #191919; font-weight: 600; font-size: ${size}px; line-height: 1.02; letter-spacing: -0.035em; max-width: 960px; }
.sub { color: #6B6B6B; font-size: 32px; font-weight: 400; letter-spacing: -0.01em; margin-top: 24px; max-width: 900px; }
.marks { position: absolute; right: 72px; top: 56px; display: flex; align-items: center; gap: 14px; }
.mark { font-weight: 600; font-size: 24px; letter-spacing: 0.02em; padding: 8px 20px; border-radius: 999px; border: 2px solid #D3D3CF; color: #191919; font-variant-numeric: tabular-nums; }
.mark.to { border-color: #6E3BEA; background: #F3EEFF; color: #5B2BD6; }
.arrow { font-size: 28px; color: #6B6B6B; }
.rule { width: 96px; height: 6px; border-radius: 3px; background: #6E3BEA; margin-bottom: 32px; }
</style></head><body><div class="panel">
<p class="name">${logo}<span>${esc(brand)}</span></p>
${chips.length ? `<div class="marks">${chips.map((c, i) => `${i ? '<span class="arrow">→</span>' : ''}<span class="mark${i === chips.length - 1 && chips.length > 1 ? ' to' : ''}">${esc(c)}</span>`).join('')}</div>` : ''}
<div><div class="rule"></div><h1>${title}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div>
</div></body></html>`;
