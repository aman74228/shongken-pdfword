// pdf.js reads text glyph by glyph. PDFs made by LibreOffice, Word and others store the real
// text of Hindi, Gujarati and other joined scripts in "ActualText" tags, because the glyphs
// alone do not spell the words. pdf.js does not pass that text on, so this small patch adds it
// to the marked-content items that getTextContent({ includeMarkedContent: true }) returns.
// The PDF to Word reader (src/pdf/pdf2word/extract.ts) then uses it in place of the glyphs.

const RULES = [
  // Minified build
  [
    'tag:N[0]instanceof Name?N[0].name:null})}break;case ve:',
    'tag:N[0]instanceof Name?N[0].name:null,actualText:N[1]instanceof Dict&&"string"==typeof N[1].get("ActualText")?stringToPDFString(N[1].get("ActualText")):null})}break;case ve:',
  ],
  // Readable builds
  [
    'type: "beginMarkedContentProps",\n                id: Number.isInteger(mcid) ? `${self.idFactory.getPageObjId()}_mc${mcid}` : null,\n                tag: args[0] instanceof Name ? args[0].name : null\n',
    'type: "beginMarkedContentProps",\n                id: Number.isInteger(mcid) ? `${self.idFactory.getPageObjId()}_mc${mcid}` : null,\n                tag: args[0] instanceof Name ? args[0].name : null,\n                actualText: args[1] instanceof Dict && typeof args[1].get("ActualText") === "string" ? stringToPDFString(args[1].get("ActualText")) : null\n',
  ],
];

// Safari before 17.4 lacks Promise.withResolvers, which the pdf.js worker uses.
const POLYFILL = 'if(!Promise.withResolvers)Promise.withResolvers=function(){let a,b;const p=new Promise(function(r,j){a=r;b=j});return{promise:p,resolve:a,reject:b}};\n';

export function patchPdfjsWorker(source) {
  for (const [from, to] of RULES) {
    if (source.includes(from)) return POLYFILL + source.replace(from, to);
  }
  throw new Error('patch-pdfjs: the pdf.js worker changed; update scripts/patch-pdfjs.mjs');
}
