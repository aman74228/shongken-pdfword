// Text about a preset: the summary line, rules, our choices and the official source with quotes.
// Returns HTML so the server can render it into the page and the browser can swap it on change.
import type { PhotoSpec, UploadKind } from '../../data/photo-specs';
import type { Plan } from '../engine/plan.ts';
import { kbRangeText } from '../engine/plan.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export const UPLOAD_NAMES: Record<UploadKind, string> = {
  photo: 'Photo',
  signature: 'Signature',
  'fingers-thumbs': 'Fingerprints',
  'left-thumb': 'Left thumb',
  declaration: 'Declaration',
  'print-photo': 'Photo to print',
};

/** "JPG · 10 to 200 KB · 350 × 450 pixels" */
export function summaryLine(plan: Plan, spec?: PhotoSpec): string {
  const parts: string[] = [plan.formats.map((f) => f.toUpperCase()).join(' or ')];
  if (plan.kb) parts.push(plan.kbMinOurs ? `up to ${plan.kb.max} KB` : kbRangeText(plan.kb)); // our own floor is shown under "Our choice"
  if (spec?.size && spec.size.unit !== 'px') {
    const u = spec.size.unit === 'in' ? ' inch' : ` ${spec.size.unit}`;
    parts.push(`${spec.size.width} × ${spec.size.height}${u}`);
  }
  if (plan.kind !== 'print-photo') {
    parts.push(plan.keepAspect ? `up to ${plan.width} pixels` : `${plan.width} × ${plan.height} pixels${plan.sizePreferred ? ' (preferred)' : ''}`);
  } else if (plan.dpi) parts.push(`${plan.dpi} DPI`);
  if (plan.dpi && plan.kind !== 'print-photo' && spec?.dpi) parts.push(`${plan.dpi} DPI`);
  if (spec?.background === 'white') parts.push('white background');
  return parts.join(' · ');
}

export function specPanelHtml(spec: PhotoSpec, plan: Plan): string {
  const first = spec.sources[0];
  const quotes = spec.sources
    .map((s) => `<blockquote><p>“${esc(s.quote)}”</p><footer>${esc(s.document)}, ${esc(s.page.toLowerCase().startsWith('web') ? 'web page' : s.page)}. <a href="${esc(s.url)}" rel="noopener" target="_blank">Open the source<span class="visually-hidden"> (opens in a new tab)</span></a></footer></blockquote>`)
    .join('');
  const conflict = spec.status === 'conflict';
  // The card shows the summary line and the short conflict note; the rest opens with
  // "Details and sources", so the picker stays visible without scrolling.
  const more = [
    spec.rules.length ? `<ul class="spec-rules">${spec.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '',
    plan.ourChoice.length ? `<p class="spec-choice"><span class="tag">Our choice</span> ${plan.ourChoice.map(esc).join(' ')}</p>` : '',
    spec.liveCapture ? `<p class="spec-note">The form also takes a live photo with your camera. You still need to upload this file.</p>` : '',
    spec.notes ? `<p class="${conflict ? 'spec-warn' : 'spec-note'}">${spec.notes.map(esc).join(' ')}</p>` : '',
    `<p class="spec-source">From the <a href="${esc(first.url)}" rel="noopener" target="_blank">${esc(first.document)}</a>${first.page.toLowerCase().startsWith('web') ? '' : `, ${esc(first.page.replace(/^Page/, 'page').replace(/^Pages/, 'pages'))}`}. Last checked ${shortDate(first.checked)}.</p>`,
    spec.nextNotice ? `<p class="spec-note">${esc(spec.nextNotice)}</p>` : '',
    conflict
      ? `<div class="spec-quotes"><p class="quotes-title">Exact wording from the notice</p>${quotes}</div>`
      : `<details class="spec-quotes"><summary>Exact wording from the notice</summary>${quotes}</details>`,
  ].join('');
  return [
    lineHtml(summaryLine(plan, spec)),
    conflict ? `<p class="spec-conflict">The notice gives two different values here. We explain our choice in the details.</p>` : '',
    `<button type="button" class="spec-toggle" aria-expanded="false" aria-controls="pt-spec-more" data-spec-toggle>Details and sources</button>`,
    `<div class="spec-more" id="pt-spec-more" data-spec-more>${more}</div>`,
  ].join('');
}

/** The one-line summary as separate parts: CSS draws the dots between them (and hides a dot that
 *  would start a wrapped line); screen readers hear a comma. */
function lineHtml(line: string): string {
  return `<p class="spec-line">${line.split(' · ').map((part, i) => `<span>${i ? '<span class="visually-hidden">, </span>' : ''}${esc(part)}</span>`).join('')}</p>`;
}

export function customPanelHtml(plan?: Plan): string {
  const line = plan
    ? [plan.formats.map((f) => f.toUpperCase()).join(' or '), plan.kb ? kbRangeText(plan.kb) : 'any file size',
      plan.keepAspect ? 'keeps your picture’s shape' : `${plan.width} × ${plan.height} pixels`].join(' · ')
    : 'Set your own size below.';
  return `${lineHtml(line)}<p class="spec-note">Use the numbers from your official notice.</p>`;
}
