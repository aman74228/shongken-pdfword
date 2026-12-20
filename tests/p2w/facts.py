# Prints facts about a Word file as JSON, for the end-to-end checks.
import sys, json, zipfile, re
from docx import Document
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
f = sys.argv[1]
d = Document(f)
z = zipfile.ZipFile(f)
names = z.namelist()
body = d.element.body
paras = [p for p in d.paragraphs]
facts = {
  'text': '\n'.join(p.text for p in paras),
  'headings': [(p.style.name if p.style is not None else 'Normal', p.text) for p in paras if p.style is not None and p.style.name.startswith('Heading')],
  'list_items': sum(1 for p in paras if p._p.find(f'.//{W}numPr') is not None),
  'tables': [[len(t.rows), len(t.columns), ' | '.join(c.text for c in t.rows[-1].cells)] for t in d.tables],
  'images': len([n for n in names if n.startswith('word/media/')]),
  'links': len(body.findall(f'.//{W}hyperlink')),
  'page_breaks': len(body.findall(f'.//{W}pageBreakBefore')),
  'sections': [str(s.orientation).split('.')[-1].split(' ')[0] for s in d.sections],
  'footer': ' '.join(z.read(n).decode() for n in names if re.match(r'word/footer\d*\.xml', n)),
  'header_text': ' / '.join(p.text for s in d.sections for p in s.header.paragraphs if p.text),
  'bold_runs': sum(1 for p in paras for r in p.runs if r.bold),
  'colored_runs': sum(1 for p in paras for r in p.runs if r.font.color is not None and r.font.color.rgb not in (None,) and str(r.font.color.rgb) != '000000'),
}
facts['footer_has_page'] = 'PAGE' in facts['footer']
facts['footer_has_numpages'] = 'NUMPAGES' in facts['footer']
del facts['footer']
print(json.dumps(facts, ensure_ascii=False))
