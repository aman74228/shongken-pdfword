# Builds side-by-side images: desktop LibreOffice | LibreOffice in the browser | Quick mode.
# Usage: python3 scripts/compare-sheets.py <browser-output-dir> <out-dir>
import subprocess, sys, glob, os, tempfile
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
font = ImageFont.load_default(size=28)

def pages(pdf, first, last):
    if not os.path.exists(pdf):
        return []
    d = tempfile.mkdtemp()
    subprocess.run(['pdftoppm', '-r', '60', '-f', str(first), '-l', str(last), '-png', pdf, f'{d}/p'], check=True)
    return [Image.open(p) for p in sorted(glob.glob(f'{d}/p*.png'))]

docs = {'resume': (1, 1), 'invoice-inr': (1, 1), 'long-report': (1, 2), 'hindi-gujarati': (1, 1), 'images-landscape': (1, 3)}
for name, (a, b) in docs.items():
    cols = [('Desktop LibreOffice', f'tests/output/desktop/{name}.desktop.pdf'),
            ('LibreOffice in browser', f'{src}/{name}.libreoffice.pdf'),
            ('Quick mode', f'{src}/{name}.quick.pdf')]
    rendered = [(label, pages(path, a, b)) for label, path in cols]
    colw = max((max((im.width for im in ims), default=500) for _, ims in rendered)) + 40
    colh = max(sum(im.height + 20 for im in ims) for _, ims in rendered) + 70
    sheet = Image.new('RGB', (colw * 3, colh), 'white')
    dr = ImageDraw.Draw(sheet)
    for i, (label, ims) in enumerate(rendered):
        x = i * colw + 20
        dr.text((x, 15), label, fill='black', font=font)
        y = 60
        if not ims:
            dr.text((x, y), '(no output)', fill='red', font=font)
        for im in ims:
            sheet.paste(im, (x, y)); dr.rectangle([x - 1, y - 1, x + im.width, y + im.height], outline='#999')
            y += im.height + 20
    sheet.save(f'{out}/{name}.png')
    print('wrote', f'{out}/{name}.png', sheet.size)
