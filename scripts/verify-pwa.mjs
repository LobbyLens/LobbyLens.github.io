import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist';
const manifest = JSON.parse(await readFile(join(root, 'asset-manifest.json'), 'utf8'));
const webManifest = JSON.parse(await readFile(join(root, 'manifest.webmanifest'), 'utf8'));
const worker = await readFile(join(root, 'sw.js'), 'utf8');
if (!webManifest.start_url || !webManifest.scope || webManifest.display !== 'standalone') throw new Error('PWA manifest is incomplete.');
if (worker.includes('__BUILD_ID__') || !/lobbylens-static-[0-9a-f]{16}/.test(worker)) throw new Error('Service worker cache version was not stamped.');
if (!worker.includes('dynamicImports') || !worker.includes("registration.scope")) throw new Error('Service worker does not cache the full scoped app.');
const files = new Set(['index.html', 'scan/apple-ocr/index.html', 'fonts/fonts.css', 'manifest.webmanifest', 'icons/apple-touch-icon.png']);
for (const icon of webManifest.icons || []) files.add(icon.src.replace(/^\.\//, ''));
const seen = new Set();
function collect(key) {
  if (seen.has(key)) return;
  const entry = manifest[key];
  if (!entry) throw new Error(`Missing PWA manifest entry: ${key}`);
  seen.add(key);
  if (entry.file) files.add(entry.file);
  for (const file of [...(entry.css || []), ...(entry.assets || [])]) files.add(file);
  for (const imported of [...(entry.imports || []), ...(entry.dynamicImports || [])]) collect(imported);
}
collect('index.html');
collect('scan/apple-ocr/index.html');
for (const file of files) await access(join(root, file));
for (const page of ['index.html', 'scan/apple-ocr/index.html']) {
  const html = await readFile(join(root, page), 'utf8');
  if (!html.includes('manifest.webmanifest') || !html.includes('icons/apple-touch-icon.png')) throw new Error(`PWA links missing from ${page}.`);
}
console.log(`PWA assets verified: ${files.size} files across both routes.`);
