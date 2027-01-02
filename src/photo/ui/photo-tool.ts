// Drives the photo tool: choose a preset, open a picture, crop and turn it, clean a signature,
// make a file inside the KB range, check a finished file, and collect files into a ZIP.
// Nothing here sends data anywhere. Pictures are released when you start again or leave.
import type { PhotoSpec } from '../../data/photo-specs';
import { readFacts, sniff } from '../engine/bytes.ts';
import { planFor, planForCustom, isInk, customProblems, SCAN_LONG_EDGE, MIN_PRINT_WIDTH, type Plan, type CustomSettings } from '../engine/plan.ts';
import { checkFile, kbText, summary, type CheckResult } from '../engine/check.ts';
import { encodeToTarget } from '../engine/target.ts';
import { cleanSignature, inkBounds } from '../engine/signature.ts';
import { drawStrip, stripLines } from '../engine/strip.ts';
import { sheetLayout, PAPER_NAMES, SHEET_DPI, type Paper } from '../engine/sheet.ts';
import { setJpegDpi } from '../engine/bytes.ts';

/** Exams whose notice forbids software edits beyond crop and size. */
// Their rules say the photo must not be altered by software.
const NO_BACKGROUND_EDIT = new Set(['indian-passport', 'uk-visa']);
import {
  openPicture, release, drawView, coverScale, turnedSize, canvasToBytes, makeCanvas, OpenError,
  type Source, type View,
} from '../engine/image.ts';
import { specPanelHtml, customPanelHtml, UPLOAD_NAMES } from './describe.ts';

const MAX_FILE = 60 * 1024 * 1024;
const CLEAN_EDGE = 2000;

interface TrayItem { name: string; data: Uint8Array; url: string; label: string; specId: string; examId: string; examName: string }

export function initPhotoTool(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
  const specs: PhotoSpec[] = JSON.parse($('[data-specs]').textContent || '[]');
  const el = {
    exam: $<HTMLSelectElement>('[data-exam]'),
    chips: $('[data-upload-chips]'),
    uploads: $('[data-uploads]'),
    custom: $('[data-custom]'),
    customProblems: $('[data-custom-problems]'),
    spec: $('[data-spec]'),
    drop: $('[data-drop]'),
    dropTitle: $('[data-drop-title]'),
    chooseLabel: $('[data-choose-label]'),
    input: $<HTMLInputElement>('[data-input]'),
    editor: $('[data-editor]'),
    stage: $('[data-stage]'),
    preview: $<HTMLCanvasElement>('[data-preview]'),
    guide: $<SVGSVGElement>('[data-guide]'),
    guideText: $('[data-guide-text]'),
    zoom: $<HTMLInputElement>('[data-zoom]'),
    angle: $<HTMLInputElement>('[data-angle]'),
    angleOut: $('[data-angle-out]'),
    cleanBox: $('[data-clean-box]'),
    clean: $<HTMLInputElement>('[data-clean]'),
    strength: $<HTMLInputElement>('[data-strength]'),
    bgBox: $('[data-bg-box]'),
    bg: $<HTMLInputElement>('[data-bg]'),
    bgNote: $('[data-bg-note]'),
    stripBox: $('[data-strip-box]'),
    strip: $<HTMLInputElement>('[data-strip]'),
    stripFields: $('[data-strip-fields]'),
    stripName: $<HTMLInputElement>('[data-strip-name]'),
    stripDate: $<HTMLInputElement>('[data-strip-date]'),
    sheet: $('[data-sheet]'),
    make: $<HTMLButtonElement>('[data-make]'),
    working: $('[data-working]'),
    workingText: $('[data-working-text]'),
    result: $('[data-result]'),
    resultImg: $<HTMLImageElement>('[data-result-img]'),
    resultName: $('[data-result-name]'),
    resultFacts: $('[data-result-facts]'),
    verdict: $('[data-verdict]'),
    checks: $('[data-checks]'),
    notes: $('[data-notes]'),
    manual: $('[data-manual]'),
    download: $<HTMLAnchorElement>('[data-download]'),
    add: $<HTMLButtonElement>('[data-add]'),
    fix: $<HTMLButtonElement>('[data-fix]'),
    tray: $('[data-tray]'),
    trayList: $('[data-tray-list]'),
    trayCount: $('[data-tray-count]'),
    next: $('[data-next]'),
    live: $('[data-live]'),
  };

  let mode = (root.dataset.mode as 'make' | 'check') || 'make';
  let spec: PhotoSpec | undefined = specs.find((s) => s.id === (root.querySelector<HTMLInputElement>('[name="pt-upload"]:checked')?.value));
  let plan: Plan = spec ? planFor(spec) : planForCustom(readCustom());

  let original: Source | undefined;
  let cleaned: HTMLCanvasElement | undefined;
  let whitened: HTMLCanvasElement | undefined;
  let lastFile: File | undefined;
  let view: View = { scale: 1, tx: 0, ty: 0, quarter: 0, angle: 0 };
  let frame = { w: 300, h: 300 };
  let result: { data: Uint8Array; url: string; name: string } | undefined;
  const tray = new Map<string, TrayItem>();
  let busy = 0; // increases on every new job so late results of old jobs are dropped

  const source = () => (cleaned ?? whitened ?? original)!;
  const announce = (t: string) => { el.live.textContent = ''; requestAnimationFrame(() => { el.live.textContent = t; }); };
  const show = (part: 'drop' | 'editor' | 'working' | 'result') => {
    el.drop.hidden = part !== 'drop';
    el.editor.hidden = part !== 'editor';
    el.working.hidden = part !== 'working';
    el.result.hidden = part !== 'result';
  };

  // ---------------------------------------------------------------- presets

  function readCustom(): CustomSettings {
    const v = (k: string) => root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-c="${k}"]`)!.value;
    const num = (k: string) => (v(k).trim() === '' ? undefined : Number(v(k)));
    return {
      width: num('width'), height: num('height'), unit: v('unit') as CustomSettings['unit'],
      dpi: Number(v('dpi')), kbMin: num('kbMin'), kbMax: num('kbMax'),
      format: v('format') as CustomSettings['format'], kind: v('kind') as CustomSettings['kind'],
    };
  }

  function chipsFor(examId: string, selectedId?: string) {
    const list = specs.filter((s) => s.examId === examId);
    el.chips.replaceChildren(...list.map((s) => {
      const label = document.createElement('label');
      const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'pt-upload', value: s.id });
      input.checked = s.id === (selectedId ?? list[0].id);
      const span = document.createElement('span');
      span.textContent = UPLOAD_NAMES[s.upload];
      label.append(input, span);
      return label;
    }));
  }

  function applyPreset() {
    const isCustom = el.exam.value === 'custom';
    el.custom.hidden = !isCustom;
    el.uploads.hidden = isCustom;
    if (isCustom) {
      spec = undefined;
      const c = readCustom();
      const problems = customProblems(c);
      el.customProblems.hidden = problems.length === 0;
      el.customProblems.textContent = problems.join(' ');
      if (!problems.length) plan = planForCustom(c);
      el.spec.innerHTML = customPanelHtml(problems.length ? undefined : plan);
    } else {
      const id = root.querySelector<HTMLInputElement>('[name="pt-upload"]:checked')?.value;
      spec = specs.find((s) => s.id === id) ?? specs.find((s) => s.examId === el.exam.value);
      plan = planFor(spec!);
      el.spec.innerHTML = specPanelHtml(spec!, plan);
    }
    syncSpecToggle();
    const noun = plan.kind === 'signature' ? 'signature' : plan.kind === 'photo' || plan.kind === 'print-photo' ? 'photo' : 'scan';
    el.dropTitle.textContent = mode === 'check' ? 'Drop the file you made' : `Drop a ${noun} here`;
    el.chooseLabel.textContent = mode === 'check' ? 'Choose file to check' : `Choose ${noun}`;
    root.querySelector('[data-reset-label]')!.textContent = `Choose another ${noun}`;
    if (!el.editor.hidden && original) { setupSignature().then(() => layout()); }
    if (!el.result.hidden && mode === 'check' && lastFile) runCheck(lastFile);
  }

  // Phones: the rules card shows one line until you open "Details and sources".
  let specOpen = false;
  function syncSpecToggle() {
    const b = el.spec.querySelector<HTMLButtonElement>('[data-spec-toggle]');
    b?.setAttribute('aria-expanded', String(specOpen));
    el.spec.querySelector('[data-spec-more]')?.classList.toggle('is-open', specOpen);
  }
  el.spec.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('[data-spec-toggle]')) return;
    specOpen = !specOpen;
    syncSpecToggle();
  });

  el.exam.addEventListener('change', () => { if (el.exam.value !== 'custom') chipsFor(el.exam.value); applyPreset(); renderTray(); });
  el.chips.addEventListener('change', applyPreset);
  el.custom.addEventListener('input', applyPreset);
  root.querySelectorAll<HTMLInputElement>('[name="pt-mode"]').forEach((r) => r.addEventListener('change', () => {
    mode = r.value as 'make' | 'check';
    root.dataset.mode = mode;
    clearCurrent();
    applyPreset();
  }));

  // ---------------------------------------------------------------- choose a file

  function showError(message: string) {
    let p = el.drop.querySelector<HTMLElement>('[data-error]');
    if (!p) {
      p = Object.assign(document.createElement('p'), { className: 'notice' });
      p.dataset.error = '';
      p.setAttribute('role', 'alert');
      el.drop.querySelector('.empty')!.append(p);
    }
    p.textContent = message;
    p.hidden = !message;
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    showError('');
    if (file.size > MAX_FILE) return showError('This file is larger than 60 MB. Choose a smaller photo.');
    if (file.size === 0) return showError('This file is empty. Choose another one.');
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const kind = sniff(head);
    if (kind === 'pdf') return showError('This is a PDF. Choose a picture file (JPG, PNG, WebP or HEIC). To turn a PDF page into a picture, use our PDF to JPG tool.');
    if (kind === 'unknown' && !/^image\//.test(file.type)) return showError('This is not a picture we can open. Choose a JPG, PNG, WebP or HEIC file.');
    lastFile = file;
    if (mode === 'check') return runCheck(file);
    const job = ++busy;
    show('working');
    el.workingText.textContent = 'Opening your photo';
    try {
      const pic = await openPicture(file, kind);
      if (job !== busy) return release(pic);
      releasePictures();
      original = pic;
      await setupSignature();
      show('editor');
      layout();
      if (el.bg.checked && !el.bgBox.hidden) setupBackground();
      el.stage.focus({ preventScroll: true });
      announce('Photo opened. Move and zoom it to fit the frame, then choose Make file.');
    } catch (e) {
      show('drop');
      showError(e instanceof OpenError ? e.message : 'We could not open this picture. Try another file.');
    }
  }

  el.input.addEventListener('change', () => { onFile(el.input.files?.[0]); el.input.value = ''; });
  el.drop.addEventListener('dragover', (e) => { e.preventDefault(); el.drop.classList.add('is-over'); });
  el.drop.addEventListener('dragleave', () => el.drop.classList.remove('is-over'));
  el.drop.addEventListener('drop', (e) => { e.preventDefault(); el.drop.classList.remove('is-over'); onFile(e.dataTransfer?.files[0]); });

  // ---------------------------------------------------------------- signature cleanup

  async function setupSignature() {
    const isSig = isInk(plan.kind);
    el.cleanBox.hidden = !isSig;
    // The passport guideline says photos must be "unaltered by computer software": no background edit there.
    el.bgBox.hidden = !(plan.kind === 'photo' || plan.kind === 'print-photo') || NO_BACKGROUND_EDIT.has(spec?.examId ?? '');
    if (el.bgBox.hidden && whitened) dropWhite();
    const stripWasHidden = el.stripBox.hidden;
    el.stripBox.hidden = !(spec ? spec.nameDateStrip : plan.kind === 'photo');
    // A notice that asks for the strip gets it ticked; Custom size leaves it off.
    if (stripWasHidden && !el.stripBox.hidden && spec?.nameDateStrip) el.strip.checked = true;
    if (el.stripBox.hidden) el.strip.checked = false;
    el.stripFields.hidden = !el.strip.checked;
    if (cleaned) { cleaned.width = 0; cleaned = undefined; }
    if (!isSig || !el.clean.checked || !original) return;
    const k = Math.min(1, CLEAN_EDGE / Math.max(original.width, original.height));
    const { c, ctx } = makeCanvas(original.width * k, original.height * k);
    ctx.drawImage(original, 0, 0, c.width, c.height);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const out = cleanSignature(img.data, c.width, c.height, { strength: Number(el.strength.value) / 100 });
    img.data.set(out);
    ctx.putImageData(img, 0, 0);
    cleaned = c;
  }

  let cleanTimer = 0;
  const reclean = () => {
    clearTimeout(cleanTimer);
    cleanTimer = window.setTimeout(async () => { await setupSignature(); layout(); }, 120);
  };
  el.clean.addEventListener('change', reclean);
  el.strength.addEventListener('input', reclean);

  // ---------------------------------------------------------------- white background

  const BG_NOTE = el.bgNote.textContent || '';
  function dropWhite() {
    if (whitened) { whitened.width = 0; whitened = undefined; }
  }
  async function setupBackground() {
    dropWhite();
    if (!el.bg.checked || !original || el.bgBox.hidden) { el.bgNote.textContent = BG_NOTE; return; }
    const job = busy;
    el.bg.disabled = true;
    el.bgNote.textContent = 'Getting the background tool ready…';
    try {
      const { whiteBackground } = await import('../engine/background.ts');
      el.bgNote.textContent = 'Making the background white…';
      const r = await whiteBackground(original);
      if (job !== busy || !el.bg.checked) { r.canvas.width = 0; return; }
      if (r.personShare < 0.04) {
        r.canvas.width = 0;
        el.bg.checked = false;
        el.bgNote.textContent = 'We could not find a person in this photo, so the background is unchanged.';
      } else {
        whitened = r.canvas;
        el.bgNote.textContent = 'Background made white. Check the edges around your hair and shoulders before you make the file.';
        announce('Background made white.');
      }
    } catch (e) {
      console.warn('White background failed', e);
      el.bg.checked = false;
      el.bgNote.textContent = navigator.onLine
        ? 'Your browser could not run the background tool. Try another browser, or take the photo against a plain white wall.'
        : 'You are offline, so we could not download the background tool. Connect and try again.';
    } finally {
      el.bg.disabled = false;
      layout(true);
    }
  }
  el.bg.addEventListener('change', setupBackground);

  // ---------------------------------------------------------------- name and date strip

  const strip = () => (el.strip.checked && !el.stripBox.hidden ? stripLines(el.stripName.value, el.stripDate.value) : []);
  el.strip.addEventListener('change', () => {
    el.stripFields.hidden = !el.strip.checked;
    if (el.strip.checked && !el.stripDate.value) el.stripDate.value = new Date().toISOString().slice(0, 10);
    if (el.strip.checked) el.stripName.focus();
    render();
  });
  el.stripName.addEventListener('input', () => render());
  el.stripDate.addEventListener('input', () => render());

  // ---------------------------------------------------------------- print sheet

  /** Physical size of a printed photo in mm, if this preset is one (passport, PAN). */
  function printMm(): { w: number; h: number } | undefined {
    const sz = spec?.size;
    if (plan.kind !== 'print-photo' || !sz || (sz.unit !== 'cm' && sz.unit !== 'mm')) return undefined;
    const k = sz.unit === 'cm' ? 10 : 1;
    const mm = { w: sz.width * k, h: sz.height * k };
    return mm.w <= 60 && mm.h <= 60 ? mm : undefined;
  }
  function syncSheet(made: boolean) {
    const mm = made ? printMm() : undefined;
    el.sheet.hidden = !mm;
    if (!mm) return;
    el.sheet.querySelectorAll<HTMLButtonElement>('[data-sheet-paper]').forEach((b) => {
      const p = b.dataset.sheetPaper as Paper;
      b.textContent = `${PAPER_NAMES[p]} sheet (${sheetLayout(mm, p).slots.length} photos)`;
    });
  }
  el.sheet.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-sheet-paper]');
    const mm = printMm();
    if (!b || !mm || !result) return;
    const paper = b.dataset.sheetPaper as Paper;
    const L = sheetLayout(mm, paper);
    const photo = await createImageBitmap(new Blob([result.data as Uint8Array<ArrayBuffer>]));
    const { c, ctx } = makeCanvas(L.width, L.height);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L.width, L.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.strokeStyle = '#b8b8b8'; ctx.lineWidth = 1;
    for (const s of L.slots) {
      ctx.drawImage(photo, s.x, s.y, L.photo.width, L.photo.height);
      ctx.strokeRect(s.x - 0.5, s.y - 0.5, L.photo.width + 1, L.photo.height + 1);
    }
    photo.close();
    const bytes = setJpegDpi(await canvasToBytes(c, 'jpg', 0.95), SHEET_DPI);
    c.width = 0;
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' })),
      download: result.name.replace(/\.(jpg|png)$/, '') + (paper === 'a4' ? '-sheet-a4.jpg' : '-sheet-4x6in.jpg'),
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    announce(`${PAPER_NAMES[paper]} sheet with ${L.slots.length} photos downloaded.`);
  });

  // ---------------------------------------------------------------- crop stage

  function frameAspect() {
    if (plan.keepAspect) { const t = turnedSize(source(), view.quarter); return t.w / t.h; }
    return plan.width / plan.height;
  }

  /** Lowest zoom: photos must fill the frame; signatures and scans may sit on white. */
  const minScale = () => coverScale(source(), view, frame.w, frame.h) * (plan.kind === 'photo' || plan.kind === 'print-photo' ? 1 : 0.25);
  const maxScale = () => coverScale(source(), view, frame.w, frame.h) * 6;

  function layout(keepView = false) {
    if (!original) return;
    const aspect = frameAspect();
    const avail = Math.min(el.stage.parentElement!.clientWidth || 320, aspect > 1.5 ? 440 : 320);
    let w = avail, h = w / aspect;
    if (h > 400) { h = 400; w = h * aspect; }
    el.stage.style.width = `${Math.round(w)}px`;
    el.stage.style.height = `${Math.round(h)}px`;
    frame = { w, h };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.preview.width = Math.round(w * dpr);
    el.preview.height = Math.round(h * dpr);
    if (!keepView) fit();
    drawGuide(aspect);
    render();
  }

  function fit() {
    view.tx = view.ty = 0;
    view.scale = coverScale(source(), view, frame.w, frame.h);
    if (isInk(plan.kind) && cleaned) {
      const box = inkBounds(readPixels(cleaned), cleaned.width, cleaned.height);
      if (box && view.quarter === 0 && view.angle === 0) {
        const cover = plan.coverage ? (plan.coverage.min + plan.coverage.max) / 200 : 0.8;
        view.scale = Math.min((frame.w * cover) / box.width, (frame.h * cover) / box.height, maxScale());
        view.tx = -(box.x + box.width / 2 - cleaned.width / 2) * view.scale;
        view.ty = -(box.y + box.height / 2 - cleaned.height / 2) * view.scale;
      }
    }
    syncZoom();
  }

  function readPixels(c: HTMLCanvasElement) {
    return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  }

  function clamp() {
    view.scale = Math.min(maxScale(), Math.max(minScale(), view.scale));
    const t = turnedSize(source(), view.quarter);
    const lim = (pic: number, fr: number) => Math.abs(pic * view.scale - fr) / 2 + (plan.kind === 'photo' || plan.kind === 'print-photo' ? 0 : fr / 2);
    view.tx = Math.max(-lim(t.w, frame.w), Math.min(lim(t.w, frame.w), view.tx));
    view.ty = Math.max(-lim(t.h, frame.h), Math.min(lim(t.h, frame.h), view.ty));
  }

  function syncZoom() {
    const lo = Math.log(minScale()), hi = Math.log(maxScale());
    el.zoom.value = String(Math.round(((Math.log(view.scale) - lo) / (hi - lo)) * 100));
  }

  let frameReq = 0;
  function render() {
    cancelAnimationFrame(frameReq);
    frameReq = requestAnimationFrame(() => {
      if (!original) return;
      const ctx = el.preview.getContext('2d')!;
      drawView(ctx, el.preview.width, el.preview.height, source(), view, frame.w);
      drawStrip(ctx, el.preview.width, el.preview.height, strip(), plan.stripShare);
    });
  }

  function drawGuide(aspect: number) {
    const W = 100 * aspect, H = 100;
    el.guide.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const line = 'fill="none" stroke="var(--accent)" stroke-width="0.8" vector-effect="non-scaling-stroke"';
    const dash = 'stroke-dasharray="5 4"';
    let svg = '';
    if (plan.kind === 'photo' || plan.kind === 'print-photo') {
      const cov = plan.coverage ? (plan.coverage.min + plan.coverage.max) / 2 / 100 : 0.7;
      // When the notice sets a name and date strip, the face sits in the part above it.
      const room = H * (1 - (plan.stripShare ?? 0));
      const faceH = room * Math.min(0.85, Math.max(0.5, cov * 0.92));
      const faceW = faceH * 0.74;
      const cy = room * 0.08 + faceH / 2;
      svg += `<ellipse cx="${W / 2}" cy="${cy}" rx="${faceW / 2}" ry="${faceH / 2}" ${line} ${dash}/>`;
      const sh = cy + faceH / 2;
      if (plan.stripShare) svg += `<line x1="0" x2="${W}" y1="${room}" y2="${room}" ${line} ${dash}/>`;
      svg += `<path d="M ${W / 2 - faceW * 1.25} ${room + 2} C ${W / 2 - faceW * 1.1} ${sh + 4}, ${W / 2 - faceW * 0.45} ${sh + 2}, ${W / 2 - faceW * 0.3} ${sh - 2} M ${W / 2 + faceW * 1.25} ${room + 2} C ${W / 2 + faceW * 1.1} ${sh + 4}, ${W / 2 + faceW * 0.45} ${sh + 2}, ${W / 2 + faceW * 0.3} ${sh - 2}" ${line} ${dash}/>`;
      if (plan.stripShare) el.guideText.textContent = 'Fit your face inside the oval. Your name and date go in the strip below the line.';
      if (!plan.stripShare) el.guideText.textContent = plan.coverage
        ? `Fit your face inside the oval. The notice asks for the face to cover ${plan.coverage.min === plan.coverage.max ? plan.coverage.min : `${plan.coverage.min} to ${plan.coverage.max}`}% of the photo.`
        : 'Fit your face inside the oval, with your shoulders at the bottom.';
    } else if (isInk(plan.kind)) {
      const c = plan.coverage ? (plan.coverage.min + plan.coverage.max) / 200 : 0.8;
      svg += `<rect x="${(W * (1 - c)) / 2}" y="${(H * (1 - c)) / 2}" width="${W * c}" height="${H * c}" rx="2" ${line} ${dash}/>`;
      el.guideText.textContent = plan.kind === 'signature' ? 'Keep the whole signature inside the dashed box.'
        : plan.kind === 'left-thumb' ? 'Keep the whole thumb impression inside the dashed box.'
        : 'Keep all the lines of your declaration inside the dashed box.';
    } else {
      el.guideText.textContent = 'Crop to the sheet with all the impressions.';
    }
    el.guide.innerHTML = svg;
  }

  // Drag, pinch, wheel and keys.
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  el.stage.addEventListener('pointerdown', (e) => {
    el.stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  el.stage.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p || !original) return;
    if (pointers.size === 1) {
      view.tx += e.clientX - p.x;
      view.ty += e.clientY - p.y;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) view.scale *= d / pinch;
      pinch = d;
      syncZoom();
    }
    clamp(); render();
  });
  const up = (e: PointerEvent) => { pointers.delete(e.pointerId); pinch = 0; };
  el.stage.addEventListener('pointerup', up);
  el.stage.addEventListener('pointercancel', up);
  el.stage.addEventListener('wheel', (e) => {
    if (!original) return;
    e.preventDefault();
    view.scale *= Math.exp(-e.deltaY * 0.0015);
    clamp(); syncZoom(); render();
  }, { passive: false });
  el.stage.addEventListener('keydown', (e) => {
    if (!original) return;
    const step = e.shiftKey ? 20 : 4;
    const k = e.key;
    if (k === 'ArrowLeft') view.tx -= step;
    else if (k === 'ArrowRight') view.tx += step;
    else if (k === 'ArrowUp') view.ty -= step;
    else if (k === 'ArrowDown') view.ty += step;
    else if (k === '+' || k === '=') view.scale *= 1.05;
    else if (k === '-' || k === '_') view.scale /= 1.05;
    else return;
    e.preventDefault();
    clamp(); syncZoom(); render();
  });
  el.zoom.addEventListener('input', () => {
    const lo = Math.log(minScale()), hi = Math.log(maxScale());
    view.scale = Math.exp(lo + (Number(el.zoom.value) / 100) * (hi - lo));
    clamp(); render();
  });
  el.angle.addEventListener('input', () => {
    view.angle = Number(el.angle.value);
    el.angleOut.textContent = `${view.angle}°`;
    clamp(); syncZoom(); render();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => b.addEventListener('click', () => {
    if (!original) return;
    view.quarter = (view.quarter + Number(b.dataset.turn) + 4) % 4;
    layout(plan.keepAspect ? false : true);
    clamp(); syncZoom(); render();
    announce(`Turned ${b.dataset.turn === '1' ? 'right' : 'left'}.`);
  }));
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { if (!el.editor.hidden) layout(); }, 150);
  });

  // ---------------------------------------------------------------- make the file

  el.make.addEventListener('click', async () => {
    if (!original) return;
    if (el.exam.value === 'custom' && customProblems(readCustom()).length) {
      el.customProblems.focus?.();
      return announce('Fix the custom size first.');
    }
    const job = ++busy;
    show('working');
    el.workingText.textContent = 'Making your file';
    try {
      let W = plan.width, H = plan.height;
      if (plan.keepAspect) {
        const long = Math.min(SCAN_LONG_EDGE, Math.max(frame.w, frame.h) / view.scale);
        const k = long / Math.max(frame.w, frame.h);
        W = Math.round(frame.w * k); H = Math.round(frame.h * k);
      }
      const { c, ctx } = makeCanvas(W, H);
      drawView(ctx, W, H, source(), view, frame.w);
      drawStrip(ctx, W, H, strip(), plan.stripShare);
      const scaled = new Map<number, HTMLCanvasElement>([[1, c]]);
      const at = (s: number) => {
        let out = scaled.get(s);
        if (!out) {
          const m = makeCanvas(W * s, H * s);
          m.ctx.imageSmoothingQuality = 'high';
          m.ctx.drawImage(c, 0, 0, m.c.width, m.c.height);
          out = m.c;
          scaled.set(s, out);
        }
        return out;
      };
      let minScale = 1;
      if (plan.keepAspect) minScale = 0.125; // no pixel rule: down to a 200-pixel long edge before giving up
      else if (!plan.exactPx && plan.minPx) minScale = Math.min(1, Math.max(plan.minPx.width / W, plan.minPx.height / H));
      // Down to 150 DPI and never under 200 pixels wide; the DPI follows, so the print size stays.
      else if (plan.printSize) minScale = Math.min(1, Math.max(0.5, MIN_PRINT_WIDTH / W));
      const r = await encodeToTarget((q, s) => canvasToBytes(at(s), plan.format, q), { format: plan.format, kb: plan.kb, dpi: plan.dpi, minScale, dpiFollowsScale: plan.printSize });
      scaled.forEach((x) => { x.width = 0; });
      if (job !== busy) return;
      const name = plan.fileName;
      setResult(r.data, name);
      const facts = readFacts(r.data);
      const results = checkFile(facts, plan);
      const notes: string[] = [];
      if (strip().length) notes.push('We added your name and date in a white strip at the bottom of the photo.');
      if (whitened) notes.push('The background was made white on your device. Your face was not changed.');
      if (r.padded) notes.push(`Your file was smaller than ${plan.kb!.min} KB, so we added ${kbText(r.padded)} of empty space inside the file to reach the minimum. The picture is not changed.`);
      if (r.scale < 1) notes.push(`To fit under ${plan.kb!.max} KB we made the picture smaller: ${facts.width} × ${facts.height} pixels${plan.printSize && facts.dpi ? ` at ${facts.dpi} DPI, so it still prints at the same size` : ''}.`);
      if (r.problem) notes.push(r.problem);
      showResult(facts, results, notes, true);
    } catch (e) {
      show('editor');
      announce(e instanceof OpenError ? e.message : 'Something went wrong while making the file. Try again.');
    }
  });

  function setResult(data: Uint8Array, name: string) {
    if (result) URL.revokeObjectURL(result.url);
    const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: data[0] === 0x89 ? 'image/png' : 'image/jpeg' }));
    result = { data, url, name };
  }

  function showResult(facts: ReturnType<typeof readFacts>, results: CheckResult[], notes: string[], made: boolean) {
    const fails = results.some((r) => r.verdict === 'fail');
    const warns = results.some((r) => r.verdict === 'warn');
    syncSheet(made);
    el.resultImg.src = result?.url ?? '';
    el.resultImg.hidden = !result;
    el.resultName.textContent = made ? result!.name : lastFile?.name ?? '';
    el.resultFacts.textContent = [
      kbText(facts.bytes),
      facts.width && facts.height ? `${facts.width} × ${facts.height} pixels` : '',
      facts.dpi ? `${facts.dpi} DPI` : '',
    ].filter(Boolean).join(' · ');
    el.verdict.dataset.tone = fails ? 'fail' : warns ? 'warn' : 'pass';
    el.verdict.textContent = made
      ? (fails ? 'Made, but it does not meet every rule' : 'Your file is ready') + '. ' + summary(results)
      : summary(results);
    el.checks.replaceChildren(...results.map((r) => {
      const li = document.createElement('li');
      li.dataset.v = r.verdict;
      const mark = document.createElement('span');
      mark.className = 'mark';
      mark.textContent = r.verdict === 'pass' ? '✓' : r.verdict === 'fail' ? '✕' : '!';
      mark.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = `${r.verdict === 'pass' ? 'Pass' : r.verdict === 'fail' ? 'Fail' : 'Check'}: ${r.message}`;
      li.append(mark, text);
      return li;
    }));
    el.notes.replaceChildren(...notes.map((n) => Object.assign(document.createElement('li'), { textContent: n })));
    el.notes.hidden = notes.length === 0;
    const manual = spec ? spec.rules.filter((r) => /background|face|ink|ears|mask|camera|shadow/i.test(r)) : [];
    el.manual.textContent = manual.length ? `Check these yourself: ${manual.join(' ')}` : '';
    el.download.hidden = el.add.hidden = !made;
    // Check my file: one tap sends the same file to Make my file with the same exam and upload.
    el.fix.hidden = made || !(fails || warns) || !lastFile || facts.kind === 'pdf';
    if (made) {
      el.download.href = result!.url;
      el.download.download = result!.name;
      el.add.textContent = tray.has(result!.name) ? 'Replace in my set' : 'Add to my set';
    }
    show('result');
    el.verdict.setAttribute('tabindex', '-1');
    el.verdict.focus({ preventScroll: false });
    announce(el.verdict.textContent);
  }

  // ---------------------------------------------------------------- check my file

  async function runCheck(file: File) {
    const job = ++busy;
    show('working');
    el.workingText.textContent = 'Checking your file';
    const data = new Uint8Array(await file.arrayBuffer());
    const facts = readFacts(data);
    if (!facts.width && facts.kind !== 'pdf') {
      try {
        const b = await createImageBitmap(new Blob([data]));
        facts.width = b.width; facts.height = b.height;
        b.close();
      } catch { /* leave unknown */ }
    }
    if (job !== busy) return;
    if (result) { URL.revokeObjectURL(result.url); result = undefined; }
    const url = URL.createObjectURL(new Blob([data]));
    result = { data, url, name: file.name };
    showResult(facts, checkFile(facts, plan), [], false);
  }

  el.fix.addEventListener('click', () => {
    const file = lastFile;
    if (!file) return;
    const make = root.querySelector<HTMLInputElement>('[name="pt-mode"][value="make"]')!;
    make.checked = true;
    mode = 'make';
    root.dataset.mode = mode;
    clearCurrent();
    applyPreset();
    announce('Opening your file in Make my file.');
    onFile(file);
  });

  // ---------------------------------------------------------------- my set and ZIP

  el.add.addEventListener('click', () => {
    if (!result) return;
    const old = tray.get(result.name);
    if (old) URL.revokeObjectURL(old.url);
    tray.set(result.name, {
      name: result.name, data: result.data, url: URL.createObjectURL(new Blob([result.data as Uint8Array<ArrayBuffer>])),
      label: spec ? UPLOAD_NAMES[spec.upload] : 'Custom size', specId: spec?.id ?? 'custom',
      examId: spec?.examId ?? 'custom', examName: spec?.examName ?? 'Custom size',
    });
    renderTray();
    announce(`${result.name} added to your set.`);
    clearCurrent();
  });

  function itemLi(t: TrayItem) {
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = '<span class="thumb"><img alt=""></span><div class="info"><p class="name"></p><p class="state"></p></div><div class="item-actions"><a class="btn-text" download>Download</a><button type="button" class="remove">Remove</button></div>';
    li.querySelector('img')!.src = t.url;
    li.querySelector('.name')!.textContent = t.name;
    li.querySelector('.state')!.textContent = `${t.label} · ${kbText(t.data.length)}`;
    const a = li.querySelector('a')!;
    a.href = t.url; a.download = t.name;
    a.setAttribute('aria-label', `Download ${t.name}`);
    const rm = li.querySelector('button')!;
    rm.setAttribute('aria-label', `Remove ${t.name}`);
    rm.addEventListener('click', () => { URL.revokeObjectURL(t.url); tray.delete(t.name); renderTray(); announce(`${t.name} removed.`); });
    return li;
  }

  /** Files are grouped by exam, each group with its own ZIP, so one form's files never mix with another's. */
  function renderTray() {
    el.tray.hidden = tray.size === 0;
    el.trayCount.textContent = `(${tray.size})`;
    const groups = new Map<string, TrayItem[]>();
    for (const t of tray.values()) groups.set(t.examId, [...(groups.get(t.examId) ?? []), t]);
    // The selected exam's files come first.
    const order = [...groups.keys()].sort((a, b) => Number(b === spec?.examId) - Number(a === spec?.examId));
    el.trayList.replaceChildren(...order.map((examId) => {
      const items = groups.get(examId)!;
      const g = document.createElement('section');
      g.className = 'group';
      g.dataset.group = examId;
      const head = document.createElement('div');
      head.className = 'group-head';
      const h = Object.assign(document.createElement('h4'), { textContent: `${items[0].examName} (${items.length})` });
      const zip = Object.assign(document.createElement('button'), { type: 'button', className: 'btn-ink zip', textContent: 'Download as ZIP' });
      zip.dataset.zip = examId;
      zip.setAttribute('aria-label', `Download as ZIP: ${items[0].examName} files`);
      zip.addEventListener('click', () => downloadZip(examId, items));
      head.append(h, zip);
      const ul = document.createElement('ul');
      ul.className = 'items';
      ul.append(...items.map(itemLi));
      g.append(head, ul);
      return g;
    }));
    // One flow for the whole form: offer the next upload for the same exam.
    const done = new Set([...tray.values()].map((t) => t.specId));
    const nextSpec = spec && specs.find((s) => s.examId === spec!.examId && !done.has(s.id) && s.upload !== 'print-photo');
    el.next.hidden = !nextSpec || tray.size === 0;
    if (nextSpec) {
      el.next.replaceChildren('Next for ' + nextSpec.examName + ': ');
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: UPLOAD_NAMES[nextSpec.upload] });
      b.addEventListener('click', () => {
        const input = root.querySelector<HTMLInputElement>(`[name="pt-upload"][value="${nextSpec.id}"]`);
        if (input) { input.checked = true; applyPreset(); }
        el.input.click();
      });
      el.next.append(b);
    }
  }

  async function downloadZip(examId: string, items: TrayItem[]) {
    const { makeZip } = await import('../../lib/zip-write');
    const blob = makeZip(items.map((t) => ({ name: t.name, data: t.data })));
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${examId}-files.zip` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  // ---------------------------------------------------------------- start again and leaving

  function releasePictures() {
    release(original); original = undefined;
    if (cleaned) { cleaned.width = 0; cleaned = undefined; }
    dropWhite();
    el.bgNote.textContent = BG_NOTE;
    view = { scale: 1, tx: 0, ty: 0, quarter: 0, angle: 0 };
    el.angle.value = '0'; el.angleOut.textContent = '0°';
    const ctx = el.preview.getContext('2d');
    ctx?.clearRect(0, 0, el.preview.width, el.preview.height);
  }

  function clearCurrent() {
    busy++;
    releasePictures();
    if (result) { URL.revokeObjectURL(result.url); result = undefined; }
    el.resultImg.removeAttribute('src');
    lastFile = undefined;
    showError('');
    show('drop');
  }

  function clearAll() {
    clearCurrent();
    el.stripName.value = ''; el.stripDate.value = ''; // the name is never kept
    el.sheet.hidden = true;
    tray.forEach((t) => URL.revokeObjectURL(t.url));
    tray.clear();
    renderTray();
  }

  $('[data-reset]').addEventListener('click', () => { clearCurrent(); el.input.click(); });
  $('[data-again]').addEventListener('click', () => { clearAll(); announce('Cleared. Nothing is kept.'); el.input.focus(); });
  window.addEventListener('pagehide', clearAll);

  // A link such as /exam-photo-resizer/sbi-clerk/#signature opens on that upload ("What next?").
  // The same link on that page itself switches the upload and brings the tool into view.
  function pickFromHash(): boolean {
    const wanted = location.hash.slice(1);
    if (!wanted || el.exam.value === 'custom') return false;
    const match = specs.find((s) => s.examId === el.exam.value && s.upload === wanted);
    const radio = match && root.querySelector<HTMLInputElement>(`[name="pt-upload"][value="${match.id}"]`);
    if (radio) radio.checked = true;
    return !!radio;
  }
  pickFromHash();
  window.addEventListener('hashchange', () => {
    if (!pickFromHash()) return;
    applyPreset();
    root.scrollIntoView({ block: 'start' });
  });
  applyPreset();
}
