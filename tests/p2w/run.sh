#!/bin/sh
# Rebuild the Node test bundle and convert the given PDFs into tests/output/p2w.
cd "$(dirname "$0")/../.." && npx esbuild tests/p2w/node-convert.ts --bundle --platform=node --format=esm --outfile=tests/p2w/.nc.mjs --external:pdfjs-dist --log-level=warning && node tests/p2w/.nc.mjs tests/output/p2w "$@" 2>&1 | grep -v Warning
