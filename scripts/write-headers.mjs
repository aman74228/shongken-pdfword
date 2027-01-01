// Writes dist/_headers for Cloudflare Pages (GitHub Pages ignores it). It does three jobs:
//  1. Cross-origin isolation for /word-to-pdf/, which LibreOffice needs. On GitHub Pages the
//     coi-serviceworker does this instead; with these headers it sees isolation and stays idle.
//  2. A Content Security Policy that lets pages talk only to this site, so a file can never be
//     sent anywhere, even by mistake. Ads will need this loosened (see docs/phase-6/CHECKLIST.md).
//  3. Long caching for files whose names change when their content changes.
// Run by `npm run build` after astro build.
import { writeFileSync } from 'node:fs';
import { BASE_PATH, CF_ANALYTICS } from '../site.config.mjs';

const b = BASE_PATH.endsWith('/') ? BASE_PATH : BASE_PATH + '/';
// Cloudflare Web Analytics (.com only): its script comes from static.cloudflareinsights.com and
// reports page visits to cloudflareinsights.com. Nothing else outside this site is allowed.
const beaconScript = CF_ANALYTICS ? ' https://static.cloudflareinsights.com' : '';
const beaconSend = CF_ANALYTICS ? ' https://cloudflareinsights.com' : '';
const policy = (script) => [
  "default-src 'self'",
  `script-src ${script}${beaconScript}`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' blob: data:${beaconSend}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
const csp = policy("'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:");
// LibreOffice's start-up code builds some functions from text (eval), so this page alone allows it.
const cspWord = policy("'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:");

const rules = [
  [`/*`, [
    `Content-Security-Policy: ${csp}`,
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()',
  ]],
  [`${b}word-to-pdf/*`, [
    '! Content-Security-Policy',
    `Content-Security-Policy: ${cspWord}`,
    'Cross-Origin-Opener-Policy: same-origin',
    'Cross-Origin-Embedder-Policy: require-corp',
  ]],
  [`${b}_assets/*`, ['Cache-Control: public, max-age=31536000, immutable']],
  [`${b}fonts/*`, ['Cache-Control: public, max-age=604800']],
  // Engine files sit in versioned folders, so they never change under the same name.
  [`${b}engines/*`, ['Cache-Control: public, max-age=31536000, immutable']],
  [`${b}word-to-pdf/engine/*`, ['Cache-Control: public, max-age=31536000, immutable']],
];
writeFileSync('dist/_headers', rules.map(([path, hs]) => `${path}\n${hs.map((h) => `  ${h}`).join('\n')}\n`).join('\n'));
console.log('dist/_headers written for base', b);
