# Prints what a Word file holds: paragraphs with style, list and formatting marks, and tables.
import sys
from docx import Document
for f in sys.argv[1:]:
    d = Document(f)
    print('=====', f)
    body = d.element.body
    for el in body.iterchildren():
        tag = el.tag.split('}')[1]
        if tag == 'p':
            from docx.text.paragraph import Paragraph
            p = Paragraph(el, d)
            num = el.find('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numPr') is not None
            br = el.find('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}pageBreakBefore') is not None
            runs = ''.join(('**' if r.bold else '') + r.text + ('**' if r.bold else '') for r in p.runs)
            print(('[PB] ' if br else '') + f'<{p.style.name if p.style is not None else "Normal"}{" LIST" if num else ""}{" "+str(p.alignment) if p.alignment is not None else ""}> {runs[:150]}')
        elif tag == 'tbl':
            from docx.table import Table
            t = Table(el, d)
            print(f'<TABLE {len(t.rows)}x{len(t.columns)}>')
            for r in t.rows: print('   | ' + ' | '.join(c.text.replace("\n", " / ")[:30] for c in r.cells))
    for s in d.sections:
        h = ' / '.join(p.text for p in s.header.paragraphs if p.text)
        ft = ' / '.join(p.text for p in s.footer.paragraphs if p.text)
        print(f'[section {s.page_width.pt:.0f}x{s.page_height.pt:.0f} {s.orientation} header="{h}" footer="{ft}"]')
