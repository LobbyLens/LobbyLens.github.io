import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const manifest = JSON.parse(await readFile('dist/asset-manifest.json', 'utf8'));
const route = 'scan/apple-ocr/index.html';
if (!manifest[route]) throw new Error('Apple OCR entry is missing from the static build.');
const seen = new Set();
function visit(key) {
  if (seen.has(key)) return;
  const entry = manifest[key];
  if (!entry) throw new Error(`Missing import ${key} from Apple OCR build.`);
  if (entry.dynamicImports?.length) throw new Error(`Apple OCR imports a dynamic module from ${key}.`);
  seen.add(key);
  for (const imported of entry.imports || []) visit(imported);
}
visit(route);
const forbidden = /tesseract|imageProcessing|OCRLab|Management|pages\/Scan|_ocr-/i;
if ([...seen].some(key => forbidden.test(key))) throw new Error('Apple OCR includes browser OCR, image processing, or management code.');
let bytes = 0, gzipBytes = 0;
for (const key of seen) {
  const file = manifest[key].file;
  if (!file?.endsWith('.js')) continue;
  const code = await readFile(`dist/${file}`);
  if (/tesseract\.js|preprocessImage|getUserMedia/.test(code.toString('utf8'))) throw new Error(`Apple OCR contains browser OCR or camera code in ${file}.`);
  bytes += code.length;
  gzipBytes += gzipSync(code).length;
}
console.log(`Apple OCR initial JS: ${(bytes / 1024).toFixed(1)} KiB (${(gzipBytes / 1024).toFixed(1)} KiB gzip), ${seen.size} static modules.`);
