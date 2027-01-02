// The web app manifest: name and icons for "Add to home screen". Built with the base path.
import { url } from '../lib/url';
export function GET() {
  const body = {
    name: 'Shongken',
    short_name: 'Shongken',
    description: 'Free PDF, photo and trend tools that run in your browser.',
    start_url: url(''),
    scope: url(''),
    display: 'browser',
    background_color: '#FFFFFF',
    theme_color: '#FFFFFF',
    icons: [
      { src: url('icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: url('icon-512.png'), sizes: '512x512', type: 'image/png' },
      { src: url('icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: url('favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
    ],
  };
  return new Response(JSON.stringify(body, null, 1), { headers: { 'Content-Type': 'application/manifest+json' } });
}
