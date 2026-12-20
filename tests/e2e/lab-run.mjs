// Runs the Phase 0 lab page in a real browser and saves the report and every PDF.
// Usage: node tests/e2e/lab-run.mjs <baseUrl> [browser] [device]
import { createRequire } from 'node:module';
const { chromium, firefox, webkit, devices } = createRequire(import.meta.url)('playwright');
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4321/shongken-pdfword/';
const which = process.argv[3] ?? 'chromium';
const device = process.argv[4];
const outDir = `tests/output/${which}${device ? '-' + device.replace(/\W+/g, '_') : ''}`;
mkdirSync(outDir, { recursive: true });

const browser = await { chromium, firefox, webkit }[which].launch();
const context = await browser.newContext(device ? devices[device] : {});
const page = await context.newPage();
const requests = [];
page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), postBytes: r.postDataBuffer()?.length ?? 0 }));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

await page.goto(base + 'word-to-pdf/lab/');
await page.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 }).catch(() => console.log('NOT cross-origin isolated'));
await page.waitForFunction(() => window.__lab, null, { timeout: 30000 });
const t0 = Date.now();
await page.evaluate(() => window.__lab.runAll());
const report = await page.evaluate(() => window.__lab.report);
const outputs = await page.evaluate(() => Object.fromEntries(Object.entries(window.__lab.outputs).map(([k, v]) => [k, Array.from(v)])));
for (const [k, arr] of Object.entries(outputs)) {
  const [file, engine] = k.split('|');
  writeFileSync(`${outDir}/${file.replace(/\.[^.]+$/, '')}.${engine}.pdf`, Buffer.from(arr));
}
report.wallSeconds = (Date.now() - t0) / 1000;
const external = requests.filter((r) => !r.url.startsWith(new URL(base).origin) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
const withBody = requests.filter((r) => r.postBytes > 0 || !['GET', 'HEAD'].includes(r.method));
report.network = { requests: requests.length, external, nonGetOrWithBody: withBody };
writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ loads: report.loads, network: report.network, env: report.env }, null, 1));
for (const r of report.results) console.log(r.engine.padEnd(12), r.file.padEnd(24), r.ok ? 'OK ' : 'ERR', (r.ms / 1000).toFixed(2) + 's', 'p=' + (r.pages ?? '-'), r.error ?? '', r.engineMemory ? (r.engineMemory / 1048576).toFixed(0) + 'MB' : '');
await browser.close();
