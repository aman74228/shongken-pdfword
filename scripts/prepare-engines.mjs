// Copies the conversion engines from node_modules into public/engines/ so they are served
// from our own site (no CDN). Large files are split into parts under 25 MiB, because
// Cloudflare Pages refuses bigger files. The browser joins the parts again.
//
// Run automatically by `npm run dev` and `npm run build`. Output is not committed.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchPdfjsWorker } from './patch-pdfjs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => join(root, 'node_modules', p);
const PART_SIZE = 20 * 1024 * 1024; // 20 MiB, safely under the 25 MiB per-file limit

function pkgVersion(name) {
  return JSON.parse(readFileSync(nm(`${name}/package.json`), 'utf8')).version;
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function split(srcPath, outDir, baseName) {
  const buf = readFileSync(srcPath);
  const parts = [];
  for (let i = 0, n = 0; i < buf.length; i += PART_SIZE, n++) {
    const chunk = buf.subarray(i, i + PART_SIZE);
    const name = `${baseName}.part${n}`;
    writeFileSync(join(outDir, name), chunk);
    parts.push({ name, bytes: chunk.length });
  }
  return { bytes: buf.length, sha256: sha256(buf), parts };
}

// The LibreOffice worker from @bentopdf/libreoffice-wasm, with three small changes.
// Each change must match exactly once, so a package update cannot silently skip one.
function patchWorker(src) {
  const patches = [
    {
      why: 'Quieter logging: "+ALL" prints every internal LibreOffice message and slows conversion.',
      from: 'i.ENV.SAL_LOG="+ALL"',
      to: 'i.ENV.SAL_LOG="-WARN-INFO"',
    },
    {
      why: 'Write extra fonts (Noto Devanagari, Gujarati) into the virtual disk before LibreOffice starts, so it can find them.',
      from: 'try{s.mkdir("/tmp");}catch{}',
      to: 'if(l.extraFonts){for(const f of l.extraFonts){s.writeFile("/instdir/share/fonts/truetype/"+f.name,new Uint8Array(f.data));}}try{s.mkdir("/tmp");}catch{}',
    },
    {
      why: 'Report how much memory the engine is using, for the Phase 0 measurements.',
      from: 'case "destroy":ze(e);break',
      to: 'case "memInfo":y({type:"memInfo",id:e.id,bytes:E&&E.HEAP8?E.HEAP8.buffer.byteLength:0});break;case "destroy":ze(e);break',
    },
  ];
  let out = src;
  for (const p of patches) {
    const count = out.split(p.from).length - 1;
    if (count !== 1) throw new Error(`Worker patch matched ${count} times: ${p.why}`);
    out = out.replace(p.from, p.to);
  }
  const header =
    '/* LibreOffice WASM worker from @bentopdf/libreoffice-wasm (MPL-2.0), modified by Shongken.\n' +
    ' * Source of the original: https://www.npmjs.com/package/@bentopdf/libreoffice-wasm\n' +
    ' * Changes:\n' +
    patches.map((p) => ' *  - ' + p.why).join('\n') +
    '\n */\n';
  return header + out;
}

// LibreOffice (main engine)
const loVersion = pkgVersion('@bentopdf/libreoffice-wasm');
const loSrc = nm('@bentopdf/libreoffice-wasm/assets');
// Inside /word-to-pdf/: the only folder with cross-origin isolation, which LibreOffice needs.
const loOut = join(root, 'public/word-to-pdf/engine/libreoffice', loVersion);
const manifestPath = join(loOut, 'manifest.json');

if (existsSync(manifestPath)) {
  console.log(`LibreOffice ${loVersion}: already prepared`);
} else {
  rmSync(join(root, 'public/word-to-pdf/engine/libreoffice'), { recursive: true, force: true });
  mkdirSync(loOut, { recursive: true });
  copyFileSync(join(loSrc, 'soffice.js'), join(loOut, 'soffice.js'));
  copyFileSync(join(loSrc, 'soffice.worker.js'), join(loOut, 'soffice.worker.js'));
  writeFileSync(join(loOut, 'lo-worker.js'), patchWorker(readFileSync(join(loSrc, 'browser.worker.global.js'), 'utf8')));
  const manifest = {
    engine: '@bentopdf/libreoffice-wasm',
    version: loVersion,
    license: 'MPL-2.0',
    // Parts are gzip-compressed. The browser joins and decompresses them.
    files: {
      wasm: split(join(loSrc, 'soffice.wasm.gz'), loOut, 'soffice.wasm.gz'),
      data: split(join(loSrc, 'soffice.data.gz'), loOut, 'soffice.data.gz'),
    },
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  const total = manifest.files.wasm.bytes + manifest.files.data.bytes;
  console.log(`LibreOffice ${loVersion}: ${(total / 1048576).toFixed(1)} MiB in ${manifest.files.wasm.parts.length + manifest.files.data.parts.length} parts`);
}

// docx-to-pdf-wasm (light engine, "Quick mode")
const quickVersion = pkgVersion('docx-to-pdf-wasm');
const quickOut = join(root, 'public/engines/quick', quickVersion);
mkdirSync(quickOut, { recursive: true });
copyFileSync(nm('docx-to-pdf-wasm/build/docx-to-pdf.opt.wasm'), join(quickOut, 'docx-to-pdf.wasm'));
console.log(`Quick engine ${quickVersion}: copied`);

// pdf.js worker (Apache-2.0), for page previews and PDF to Word. A copy sits inside /word-to-pdf/,
// because a worker script outside the isolated folder is refused there.
const pdfjsVersion = pkgVersion('pdfjs-dist');
for (const dir of ['public/word-to-pdf/engine/pdfjs', 'public/engines/pdfjs']) {
  const o = join(root, dir, pdfjsVersion);
  mkdirSync(o, { recursive: true });
  writeFileSync(join(o, 'pdf.worker.min.mjs'), patchPdfjsWorker(readFileSync(nm('pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8')));
}
// The same patch for the Node build used by the PDF to Word tests.
mkdirSync(join(root, 'tests/output'), { recursive: true });
writeFileSync(join(root, 'tests/output/pdf.worker.legacy.mjs'), patchPdfjsWorker(readFileSync(nm('pdfjs-dist/legacy/build/pdf.worker.mjs'), 'utf8')));
console.log(`pdf.js worker ${pdfjsVersion}: copied and patched (ActualText)`);

// Cross-origin isolation helper for GitHub Pages (no custom headers there).
// It sits inside the page's folder, so its scope is that folder only.
const coiTargets = ['public/word-to-pdf'];
for (const t of coiTargets) {
  mkdirSync(join(root, t), { recursive: true });
  copyFileSync(nm('coi-serviceworker/coi-serviceworker.min.js'), join(root, t, 'coi-serviceworker.js'));
}
console.log('coi-serviceworker: copied');

// Phase 0 lab: serve the test documents so the lab page can run them with one tap.
const fixturesOut = join(root, 'public/word-to-pdf/lab/fixtures');
mkdirSync(fixturesOut, { recursive: true });
for (const f of readdirSync(join(root, 'tests/fixtures'), { withFileTypes: true })) if (f.isFile()) copyFileSync(join(root, 'tests/fixtures', f.name), join(fixturesOut, f.name));
console.log('lab fixtures: copied');

// Photo tool: white background model (MediaPipe selfie segmenter, Apache-2.0) and its
// WebAssembly, served from our own site and downloaded only when a visitor turns it on.
const photoOut = join(root, 'public/photo-engine');
mkdirSync(join(photoOut, 'wasm'), { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'])
  copyFileSync(nm(`@mediapipe/tasks-vision/wasm/${f}`), join(photoOut, 'wasm', f));
copyFileSync(join(root, 'src/photo/models/selfie_segmenter.tflite'), join(photoOut, 'selfie_segmenter.tflite'));
console.log('photo background model: copied');
