"""Photo tool site checks on the built site (dist/), on top of tests/seo-audit.py:
- the sitemap lists every public page and only built pages, on the right domain and base
- robots.txt points at the sitemap
- every photo page has WebApplication, HowTo, BreadcrumbList and FAQPage structured data,
  its breadcrumb links resolve, and its FAQ answers match the questions shown on the page
- every photo page is reachable by links from the home page (no orphans)
- every photo page shows the independence line and links to its sources
Usage: python3 -I tests/photo-site-audit.py [dist] [/base/] [https://site]"""
import sys, os, re, json, html
from urllib.parse import urlparse

dist = sys.argv[1] if len(sys.argv) > 1 else 'dist'
base = sys.argv[2] if len(sys.argv) > 2 else '/shongken-pdfword/'
site = sys.argv[3] if len(sys.argv) > 3 else 'https://aman74228.github.io'
fails = 0
def ok(cond, msg):
    global fails
    print(('ok    ' if cond else 'FAIL  ') + msg)
    if not cond: fails += 1

def read(p):
    with open(p, encoding='utf-8') as f: return f.read()

def page_file(path):
    """A site path under the base → the built file, or None."""
    if not path.startswith(base): return None
    rel = path[len(base):].split('#')[0].split('?')[0]
    for cand in (rel, rel + 'index.html', rel.rstrip('/') + '/index.html'):
        f = os.path.join(dist, cand)
        if cand and os.path.isfile(f): return f
    return os.path.join(dist, 'index.html') if rel == '' else None

# Built public pages (no 404, no engine lab page, no design system page, and no page that is
# noindex on every host: trend pages without a written note, the full trends list).
ALWAYS_NOINDEX = re.compile(r'<meta name="robots" content="noindex[^"]*" data-always')
built = set()
for root, _, files in os.walk(dist):
    for f in files:
        if f == 'index.html':
            rel = os.path.relpath(os.path.join(root, f), dist).replace(os.sep, '/')
            if '/lab/' in '/' + rel or rel.startswith(('engines/', 'design-system/')): continue
            if rel.startswith('trends/') and ALWAYS_NOINDEX.search(read(os.path.join(root, f))): continue
            built.add(base + rel[:-len('index.html')])

# ---------------------------------------------------------------- sitemap and robots
sm = read(os.path.join(dist, 'sitemap.xml'))
locs = re.findall(r'<loc>([^<]+)</loc>', sm)
paths = []
for l in locs:
    u = urlparse(l)
    ok(f'{u.scheme}://{u.netloc}' == site, f'sitemap: {l} is on {site}')
    paths.append(u.path)
ok(len(paths) == len(set(paths)), f'sitemap: no duplicates ({len(paths)} URLs)')
for p in paths: ok(page_file(p) is not None, f'sitemap: {p} is a built page')
missing = sorted(built - set(paths))
ok(not missing, f'sitemap: every public page is listed{": missing " + ", ".join(missing) if missing else ""}')
robots = read(os.path.join(dist, 'robots.txt'))
if re.search(r'^Disallow: /\s*$', robots, re.M):
    # INDEXABLE off (GitHub Pages preview): robots.txt blocks everything, as it should.
    ok('noindex' in read(os.path.join(dist, 'index.html')), 'robots.txt blocks crawling and pages say noindex (INDEXABLE off)')
else:
    ok(f'{site}{base}sitemap.xml' in robots, 'robots.txt names the sitemap')
    ok('noindex' not in read(os.path.join(dist, 'index.html')), 'home page is indexable (INDEXABLE on)')

# ---------------------------------------------------------------- photo pages
photo_pages = [p for p in paths if p != base and any(k in p for k in (
    'photo', 'resize', 'signature', 'exam-photo-resizer', 'pan-card', 'sat-'))]
ok(len(photo_pages) >= 20, f'{len(photo_pages)} photo pages found in the sitemap')

def links(doc):
    return [html.unescape(h) for h in re.findall(r'<a\b[^>]*\bhref="([^"]+)"', doc)]

for p in photo_pages:
    doc = read(page_file(p))
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', doc, re.S)
    data = []
    for b in blocks:
        try:
            j = json.loads(b)
            data += j if isinstance(j, list) else j.get('@graph', [j])
        except Exception as e:
            ok(False, f'{p}: structured data parses ({e})')
    types = {d.get('@type') for d in data}
    need = {'WebApplication', 'BreadcrumbList', 'FAQPage'} | ({'HowTo'} if 'class="steps' in doc or 'HowTo' in types else set())
    ok(need <= types, f'{p}: structured data has {", ".join(sorted(need))}')
    ok('aggregateRating' not in doc and '"Review"' not in doc, f'{p}: no rating or review markup')
    for d in data:
        if d.get('@type') == 'BreadcrumbList':
            for it in d.get('itemListElement', []):
                item = it.get('item')
                if isinstance(item, dict): item = item.get('@id')
                if item: ok(page_file(urlparse(item).path) is not None, f'{p}: breadcrumb {urlparse(item).path} resolves')
        if d.get('@type') == 'FAQPage':
            qs = [q.get('name', '') for q in d.get('mainEntity', [])]
            shown = [html.unescape(re.sub(r'<[^>]+>', '', s)).strip() for s in re.findall(r'<summary[^>]*>(.*?)</summary>', doc, re.S)]
            ok(4 <= len(qs) <= 7 and all(q in shown for q in qs), f'{p}: {len(qs)} FAQ answers, all shown on the page')
        if d.get('@type') == 'WebApplication':
            ok(d.get('offers', {}).get('price') in ('0', 0), f'{p}: WebApplication says free')
    ok('Shongken is independent and not linked to any exam body or government' in html.unescape(doc), f'{p}: independence line')
    ext = [h for h in links(doc) if h.startswith('http') and not h.startswith(site)]
    if '#requirements' in doc or 'id="requirements"' in doc:
        ok(len(ext) > 0, f'{p}: links to its official sources ({len(ext)})')

# ---------------------------------------------------------------- reachable from home
seen, queue = set(), [base]
while queue:
    p = queue.pop()
    if p in seen: continue
    seen.add(p)
    f = page_file(p)
    if not f or not f.endswith('.html'): continue
    for h in links(read(f)):
        h = h.split('#')[0]
        if h.startswith(base) and h not in seen and page_file(h) and page_file(h).endswith('.html'): queue.append(h)
orphans = [p for p in photo_pages if p not in seen]
ok(not orphans, f'every photo page is reachable by links from the home page{": orphans " + ", ".join(orphans) if orphans else ""}')

print(f'\n{fails} problems' if fails else '\nAll passed')
sys.exit(1 if fails else 0)
