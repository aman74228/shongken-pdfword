"""Builds the PDF test files in tests/fixtures/pdf/. All content is made up.
Needs desktop LibreOffice (soffice), pdftoppm, Pillow and pypdf. Run: python3 scripts/make-pdf-fixtures.py
"""
import os, shutil, subprocess, tempfile
from PIL import Image
from pypdf import PdfReader, PdfWriter

root = os.path.join(os.path.dirname(__file__), '..')
src = os.path.join(root, 'tests', 'fixtures')
out = os.path.join(src, 'pdf')
os.makedirs(out, exist_ok=True)

# 1. Text PDFs made by desktop LibreOffice from the Word fixtures.
docs = ['resume.docx', 'invoice-inr.docx', 'long-report.docx', 'hindi-gujarati.docx', 'images-landscape.docx']
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', tmp] + [os.path.join(src, d) for d in docs],
                   check=True, capture_output=True)
    for d in docs:
        shutil.copy(os.path.join(tmp, d.replace('.docx', '.pdf')), os.path.join(out, d.replace('.docx', '.pdf')))
print('text PDFs: done')

# 2. A scanned PDF: the resume as a picture, with no text layer.
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['pdftoppm', '-r', '110', '-png', '-singlefile', os.path.join(out, 'resume.pdf'), os.path.join(tmp, 'page')], check=True)
    Image.open(os.path.join(tmp, 'page.png')).convert('RGB').save(os.path.join(out, 'scanned.pdf'), resolution=110)
print('scanned.pdf: done')

# 3. A locked PDF (password test1234).
w = PdfWriter(clone_from=PdfReader(os.path.join(out, 'invoice-inr.pdf')))
w.encrypt(user_password='test1234', owner_password='owner-test', algorithm='AES-256')
with open(os.path.join(out, 'locked.pdf'), 'wb') as f:
    w.write(f)
print('locked.pdf: done')

# 4. Broken inputs.
data = open(os.path.join(out, 'resume.pdf'), 'rb').read()
open(os.path.join(out, 'corrupt.pdf'), 'wb').write(data[: len(data) // 3])
open(os.path.join(out, 'not-a-pdf.pdf'), 'w').write('This is a plain text file with a .pdf name.\n')
print('corrupt.pdf, not-a-pdf.pdf: done')
