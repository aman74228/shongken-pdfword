// "Check my file": compares a finished file with the rules and explains each result in plain English.
import type { ImageFacts } from './bytes.ts';
import type { Plan } from './plan.ts';
import { safeBytes, kbRangeText, MIN_PRINT_WIDTH } from './plan.ts';

export type Verdict = 'pass' | 'fail' | 'warn';

export interface CheckResult {
  rule: 'format' | 'size' | 'pixels' | 'shape' | 'dpi';
  verdict: Verdict;
  /** One line, e.g. "Too big: 64 KB. Must be 20 to 50 KB." */
  message: string;
}

const formatName: Record<string, string> = {
  jpg: 'JPG', png: 'PNG', webp: 'WebP', gif: 'GIF', heic: 'HEIC', bmp: 'BMP', pdf: 'PDF', unknown: 'an unknown type',
};

/** "64 KB" or "9.8 KB". A kilobyte here is 1024 bytes, as most phones and computers show it. */
export function kbText(bytes: number): string {
  const kb = bytes / 1024;
  return `${kb >= 100 ? Math.round(kb) : Math.round(kb * 10) / 10} KB`;
}


export function checkFile(facts: ImageFacts, plan: Plan): CheckResult[] {
  const out: CheckResult[] = [];
  const allowed = plan.formats.map((f) => formatName[f]).join(' or ');

  if ((plan.formats as string[]).includes(facts.kind)) {
    out.push({ rule: 'format', verdict: 'pass', message: `Type: ${formatName[facts.kind]}.` });
  } else {
    out.push({ rule: 'format', verdict: 'fail', message: `Wrong type: ${formatName[facts.kind]}. Must be ${allowed}.` });
  }

  if (plan.kb) {
    const { max } = plan.kb;
    const min = plan.kb.min ?? 0;
    const safe = safeBytes(plan.kb);
    const must = plan.kbMinOurs ? `Must be up to ${max} KB.` : `Must be ${kbRangeText(plan.kb)}.`;
    const size = kbText(facts.bytes);
    if (facts.bytes > max * 1024) {
      out.push({ rule: 'size', verdict: 'fail', message: `Too big: ${size}. ${must}` });
    } else if (facts.bytes < min * 1000 && plan.kbMinOurs) {
      // Our own floor (US visa: 20:1 compression at the planned size), not the notice's number.
      out.push({ rule: 'size', verdict: 'warn', message: `Small: ${size}. Our choice is at least ${min} KB, so the picture is not squeezed past the compression limit. It may still be accepted. ${must}` });
    } else if (facts.bytes < min * 1000) {
      out.push({ rule: 'size', verdict: 'fail', message: `Too small: ${size}. ${must}` });
    } else if (facts.bytes > safe.max || facts.bytes < safe.min) {
      // Inside the range one way of counting, outside the other (1 KB = 1000 or 1024 bytes).
      const edge = facts.bytes > safe.max ? 'top' : 'bottom';
      out.push({
        rule: 'size', verdict: 'warn',
        message: `Borderline: ${size} (${facts.bytes.toLocaleString('en-IN')} bytes) is at the ${edge} edge. Some portals count a KB as 1000 bytes and some as 1024, so it may be rejected. ${must}`,
      });
    } else {
      out.push({ rule: 'size', verdict: 'pass', message: min ? `Size: ${size}, inside ${kbRangeText(plan.kb)}.` : `Size: ${size}, under ${max} KB.` });
    }
  }

  if (plan.printSize && facts.width && facts.width < MIN_PRINT_WIDTH) {
    out.push({ rule: 'pixels', verdict: 'warn', message: `Narrow: ${facts.width} pixels wide. Under ${MIN_PRINT_WIDTH} pixels, details may be hard to see. The notice sets no pixel size.` });
  }

  const w = facts.width, h = facts.height;
  if (w && h) {
    const px = `${w} × ${h} pixels`;
    if (plan.exactPx) {
      const e = plan.exactPx;
      out.push(w === e.width && h === e.height
        ? { rule: 'pixels', verdict: 'pass', message: `Pixels: ${px}.` }
        : plan.sizePreferred
          ? { rule: 'pixels', verdict: 'warn', message: `Not the preferred size: ${px}. The notice prefers ${e.width} × ${e.height} pixels.` }
          : { rule: 'pixels', verdict: 'fail', message: `Wrong size: ${px}. Must be ${e.width} × ${e.height} pixels.` });
    } else if (plan.minPx || plan.maxPx) {
      const lo = plan.minPx, hi = plan.maxPx;
      if (lo && (w < lo.width || h < lo.height)) {
        out.push({ rule: 'pixels', verdict: 'fail', message: `Too small: ${px}. Must be at least ${lo.width} × ${lo.height} pixels.` });
      } else if (hi && (w > hi.width || h > hi.height)) {
        out.push({ rule: 'pixels', verdict: 'fail', message: `Too large: ${px}. Must be at most ${hi.width} × ${hi.height} pixels.` });
      } else {
        out.push({ rule: 'pixels', verdict: 'pass', message: `Pixels: ${px}, inside the allowed range.` });
      }
    } else if (!plan.keepAspect && plan.kind !== 'print-photo') {
      // The notice sets no pixel size: report it so people can see what they have.
      out.push({ rule: 'pixels', verdict: 'pass', message: `Pixels: ${px}. The notice sets no pixel size.` });
    }
    if (!plan.aspect) {
      const shape = shapeCheck(w, h, plan);
      if (shape) out.push(shape);
    }
    if (plan.aspect) {
      const r = w / h;
      const { min, max } = plan.aspect;
      const shown = Math.round(r * 100) / 100;
      out.push(r >= min - 0.005 && r <= max + 0.005
        ? { rule: 'shape', verdict: 'pass', message: `Shape: width is ${shown} × the height, inside ${min} to ${max}.` }
        : { rule: 'shape', verdict: 'fail', message: `Wrong shape: width is ${shown} × the height. Must be ${min} to ${max}.` });
    }
  } else if (plan.exactPx || plan.minPx || plan.maxPx) {
    out.push({ rule: 'pixels', verdict: 'warn', message: 'We could not read the pixel size of this file.' });
  }

  if (plan.dpi && plan.dpiRequired && plan.kind !== 'print-photo') {
    out.push(facts.dpi === plan.dpi
      ? { rule: 'dpi', verdict: 'pass', message: `DPI: ${facts.dpi}.` }
      : plan.sizePreferred
        ? { rule: 'dpi', verdict: 'warn', message: `${facts.dpi ? `DPI is ${facts.dpi}` : 'No DPI in the file'}. The notice prefers ${plan.dpi}.` }
        : { rule: 'dpi', verdict: 'fail', message: facts.dpi ? `Wrong DPI: ${facts.dpi}. Must be ${plan.dpi}.` : `No DPI in the file. Must be ${plan.dpi}.` });
  }
  return out;
}

const KIND_NAME: Record<string, string> = {
  photo: 'a photo', signature: 'a signature', 'left-thumb': 'a thumb impression', declaration: 'a declaration',
};
const orient = (r: number) => (r > 1.1 ? 'wide' : r < 0.9 ? 'tall' : 'square');

/**
 * Warns when a picture's shape is clearly not what this upload needs, e.g. a tall photo
 * given as a signature. Compares with the shape we make (from the notice, or our choice).
 */
export function shapeCheck(w: number, h: number, plan: Plan): CheckResult | undefined {
  if (plan.keepAspect || plan.kind === 'print-photo' || plan.kind === 'fingers-thumbs') return undefined;
  const r = w / h, want = plan.width / plan.height;
  const thing = KIND_NAME[plan.kind] ?? 'this upload';
  const round = (x: number) => Math.round(x * 10) / 10;
  if (orient(r) !== orient(want)) {
    return {
      rule: 'shape', verdict: 'warn',
      message: `Wrong shape: this picture is ${orient(r)}, but ${thing} here should be ${orient(want)} (${plan.width} × ${plan.height} pixels). Is this the right file?`,
    };
  }
  if (Math.abs(Math.log(r / want)) > Math.log(1.25)) {
    return {
      rule: 'shape', verdict: 'warn',
      message: `Shape is off: the width is ${round(r)} × the height, but ${thing} here is about ${round(want)} × (${plan.width} × ${plan.height} pixels).`,
    };
  }
  return undefined;
}

export function summary(results: CheckResult[]): string {
  const fails = results.filter((r) => r.verdict === 'fail').length;
  const warns = results.filter((r) => r.verdict === 'warn').length;
  if (fails) return `${fails} ${fails === 1 ? 'problem' : 'problems'} found.`;
  if (warns) return `No problems found, but ${warns === 1 ? 'one thing needs' : `${warns} things need`} a look.`;
  return 'Every rule we can check passed.';
}
