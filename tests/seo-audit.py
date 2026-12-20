"""Checks the built site (dist/): unique title, description, H1 and canonical per page; one H1;
Open Graph tags; structured data parses and has no rating markup; every internal link and asset
resolves to a built file; descriptive link text. Usage: python3 tests/seo-audit.py [dist] [/base/]"""
import sys, os, re, json, html
from html.parser import HTMLParser
dist = sys.argv[1] if len(sys.argv) > 1 else 'dist'
base = sys.argv[2] if len(sys.argv) > 2 else '/shongken-pdfword/'

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.title=''; s.meta={}; s.links=[]; s.h1=0; s.ld=[]; s._in=None; s._buf=''; s.anchors=[]; s._a=None; s.canon=None; s.srcs=[]
    def handle_starttag(s, t, a):
        a = dict(a)
        if t == 'title': s._in = 'title'
        if t == 'h1': s.h1 += 1
        if t == 'meta': s.meta[a.get('name') or a.get('property')] = a.get('content')
        if t == 'link' and a.get('rel') == 'canonical': s.canon = a.get('href')
        if t == 'link' and a.get('href'): s.srcs.append(a['href'])
        if t == 'script' and a.get('type') == 'application/ld+json': s._in = 'ld'; s._buf = ''
        if t == 'script' and a.get('src'): s.srcs.append(a['src'])
        if t == 'img' and a.get('src'): s.srcs.append(a['src'])
        if t == 'a' and a.get('href'): s._a = [a['href'], '', a.get('aria-label')]
    def handle_endtag(s, t):
        if t == 'title' or (t == 'script' and s._in == 'ld'):
            if s._in == 'ld': s.ld.append(s._buf)
            s._in = None
        if t == 'a' and s._a: s.anchors.append(s._a); s._a = None
    def handle_data(s, d):
        if s._in == 'title': s.title += d
        if s._in == 'ld': s._buf += d
        if s._a: s._a[1] += d

pages = {}
for root, _, files in os.walk(dist):
    for f in files:
        if f.endswith('.html'): pages[os.path.join(root, f)] = None
fails = 0
def bad(msg):
    global fails; fails += 1; print('FAIL ', msg)
seen = {'title': {}, 'description': {}, 'canonical': {}}
def exists(href, page):
    h = href.split('#')[0].split('?')[0]
    if not h or h.startswith(('http://', 'https://', 'mailto:', 'data:', 'blob:')): return True
    if not h.startswith('/'): h = os.path.normpath(os.path.join(os.path.dirname(page[len(dist):]), h))
    if not h.startswith(base): return False
    p = os.path.join(dist, h[len(base):])
    return os.path.isfile(p) or os.path.isfile(os.path.join(p, 'index.html'))
for page in sorted(pages):
    rel = page[len(dist):]
    p = P(); p.feed(open(page, encoding='utf8').read())
    lab = '/lab/' in rel or rel.endswith('404.html')
    if p.h1 != 1: bad(f'{rel}: {p.h1} H1s')
    d = p.meta.get('description') or ''
    if not (50 <= len(d) <= 170) and not lab: bad(f'{rel}: description length {len(d)}')
    if not (10 <= len(p.title) <= 70) and not lab: bad(f'{rel}: title length {len(p.title)} "{p.title}"')
    for k, v in (('title', p.title), ('description', d), ('canonical', p.canon)):
        if v in seen[k]: bad(f'{rel}: same {k} as {seen[k][v]}')
        seen[k][v] = rel
    for k in ('og:title', 'og:description', 'og:image', 'og:url', 'twitter:card'):
        if not p.meta.get(k): bad(f'{rel}: missing {k}')
    if p.meta.get('og:image'):
        img = p.meta['og:image'].split('github.io', 1)[-1]
        if not exists(img, page): bad(f'{rel}: og:image missing {img}')
    for j in p.ld:
        try: data = json.loads(j)
        except Exception as e: bad(f'{rel}: JSON-LD does not parse: {e}'); continue
        if re.search(r'aggregateRating|"Review"|ratingValue', j): bad(f'{rel}: rating markup')
    for href, text, label in p.anchors:
        if not exists(href, page): bad(f'{rel}: broken link {href}')
        t = (label or re.sub(r'\s+', ' ', text)).strip().lower()
        if t in ('click here', 'here', 'read more', 'more', 'link', ''): bad(f'{rel}: vague link text "{t}" → {href}')
    for src in p.srcs:
        if not exists(src, page): bad(f'{rel}: missing asset {src}')
    print(f'ok    {rel:32} {p.title[:60]}')
print(f'{len(pages)} pages, {fails} problems')
sys.exit(1 if fails else 0)
