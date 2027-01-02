"""Launch rules for a built site (dist/). Usage:
  python3 -I tests/launch-audit.py github [dist]
  python3 -I tests/launch-audit.py domain https://shongken.com [dist]
github: every page noindex, robots.txt blocks all, addresses on github.io under /shongken-pdfword/.
domain: pages indexable (except the few that are always noindex), robots.txt allows and names the
sitemap, every canonical, share image and sitemap address on the domain, contact shows hello@.
Both: title <= 60, description <= 155, canonical and share image on every page, favicon set, and
COOP/COEP in _headers on /word-to-pdf/ only."""
import glob, html, json, os, re, sys

mode = sys.argv[1]
site = sys.argv[2].rstrip('/') if mode == 'domain' else 'https://aman74228.github.io'
dist = sys.argv[3] if mode == 'domain' and len(sys.argv) > 3 else (sys.argv[2] if mode == 'github' and len(sys.argv) > 2 else 'dist')
base = '/' if mode == 'domain' else '/shongken-pdfword/'
root = site + base
ALWAYS_NOINDEX = {'404.html', 'design-system/index.html', 'word-to-pdf/lab/index.html', 'trends/all/index.html'}
bad = []
def fail(m): bad.append(m)

pages = sorted(glob.glob(f'{dist}/**/*.html', recursive=True))
for f in pages:
    rel = os.path.relpath(f, dist)
    s = open(f, encoding='utf8').read()
    noindex = re.search(r'<meta name="robots" content="[^"]*noindex', s) is not None
    trend_page = rel.startswith('trends/') and rel.count('/') == 2 and rel not in ALWAYS_NOINDEX and not rel.startswith(('trends/methodology', 'trends/game', 'trends/calls'))
    if mode == 'github' and not noindex: fail(f'{rel}: no noindex on github.io')
    if mode == 'domain' and noindex and rel not in ALWAYS_NOINDEX and not trend_page: fail(f'{rel}: noindex on the domain')
    if rel == '404.html': continue
    t = re.search(r'<title>(.*?)</title>', s, re.S); d = re.search(r'<meta name="description" content="([^"]*)"', s)
    if not t or len(html.unescape(t.group(1))) > 60: fail(f'{rel}: title missing or over 60')
    if not d or len(html.unescape(d.group(1))) > 155: fail(f'{rel}: description missing or over 155')
    c = re.search(r'<link rel="canonical" href="([^"]+)"', s)
    if not c or not c.group(1).startswith(root): fail(f'{rel}: canonical not on {root}: {c and c.group(1)}')
    og = re.search(r'<meta property="og:image" content="([^"]+)"', s)
    if not og or not og.group(1).startswith(root): fail(f'{rel}: share image not on {root}')
    for icon in ('favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest'):
        if f'{base}{icon}' not in s: fail(f'{rel}: no link to {icon}'); break

robots = open(f'{dist}/robots.txt').read()
if mode == 'github' and 'Disallow: /\n' not in robots: fail('robots.txt does not block all on github.io')
if mode == 'domain' and (re.search(r'^Disallow: /$', robots, re.M) or f'Sitemap: {root}sitemap.xml' not in robots): fail('robots.txt blocks the domain or misses the sitemap')
locs = re.findall(r'<loc>([^<]+)</loc>', open(f'{dist}/sitemap.xml').read())
if not locs or any(not l.startswith(root) for l in locs): fail('sitemap addresses not on the site')
contact = open(f'{dist}/contact/index.html', encoding='utf8').read()
host = site.split('//')[1]
if mode == 'domain' and f'hello@{host}' not in contact: fail('contact page does not show hello@')
if mode == 'github' and 'hello@' in contact: fail('contact shows hello@ before the domain is live')
for f in ('favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'brand/logo-512.png', 'site.webmanifest'):
    if not os.path.isfile(f'{dist}/{f}'): fail(f'{f} missing')
man = json.load(open(f'{dist}/site.webmanifest'))
if not all(i['src'].startswith(base) for i in man['icons']): fail('manifest icons not under the base path')
hdr = open(f'{dist}/_headers').read()
blocks = re.split(r'\n(?=\S)', hdr)
for b in blocks:
    path = b.split('\n', 1)[0].strip()
    if 'Cross-Origin-Embedder-Policy' in b and path != f'{base}word-to-pdf/*': fail(f'_headers: COEP on {path}')
if not any(b.startswith(f'{base}word-to-pdf/*') and 'Cross-Origin-Opener-Policy: same-origin' in b for b in blocks): fail('_headers: no COOP on /word-to-pdf/')

# The Trends game is built only when TRENDS_GAME is on; Trend Calls only once a call exists.
game_on = os.environ.get('TRENDS_GAME') == 'true'
calls_file = os.environ.get('TRENDS_CALLS_FILE') or 'data/trend-calls.json'
has_calls = bool(json.load(open(calls_file)).get('calls'))
hub = open(f'{dist}/trends/index.html', encoding='utf8').read() if os.path.isfile(f'{dist}/trends/index.html') else ''
sm = open(f'{dist}/sitemap.xml').read()
for name, on in (('game', game_on), ('calls', has_calls)):
    built = os.path.isdir(f'{dist}/trends/{name}')
    linked = f'{base}trends/{name}/' in hub or f'/trends/{name}/' in sm
    if not on and (built or linked): fail(f'/trends/{name}/ is built or linked while it should be hidden')
    print(f'/trends/{name}/: {"on" if on else "hidden"}, built {built}, linked {linked}')

for m in bad[:40]: print('FAIL ', m)
print(f'{mode}: {len(pages)} pages, {len(bad)} problems')
sys.exit(1 if bad else 0)
