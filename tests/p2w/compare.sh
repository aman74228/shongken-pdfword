#!/bin/sh
# Side-by-side pictures: the original PDF page (left) and the Word file from the browser test,
# opened in desktop LibreOffice (right). Writes docs/phase-3/compare-*.png.
cd "$(dirname "$0")/../.."
S=$(mktemp -d)
cp tests/output/p2w-e2e/chromium/*.docx "$S"/
(cd "$S" && timeout 300 soffice --headless --convert-to pdf ./*.docx >/dev/null 2>&1)
mkdir -p docs/phase-3
for f in resume invoice-inr long-report hindi-gujarati images-landscape; do
  for pg in 1 2; do
    [ "$pg" = 2 ] && [ "$f" != images-landscape ] && [ "$f" != long-report ] && continue
    pdftoppm -r 60 -f $pg -l $pg -png tests/fixtures/pdf/$f.pdf "$S/a-$f-$pg"
    pdftoppm -r 60 -f $pg -l $pg -png "$S/$f.pdf" "$S/b-$f-$pg"
    convert "$(ls "$S"/a-$f-$pg*.png | head -1)" "$(ls "$S"/b-$f-$pg*.png | head -1)" -bordercolor '#888' -border 1 +append docs/phase-3/compare-$f-p$pg.png
  done
done
rm -rf "$S"
