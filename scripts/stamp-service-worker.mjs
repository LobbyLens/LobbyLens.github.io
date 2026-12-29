import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = 'dist';
const files = [];
async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (relative(root, path).replaceAll('\\', '/') !== 'sw.js') files.push(path);
  }
}
await visit(root);
const hash = createHash('sha256');
for (const path of files.sort()) {
  hash.update(relative(root, path).replaceAll('\\', '/'));
  hash.update(await readFile(path));
}
const buildId = hash.digest('hex').slice(0, 16);
const swPath = join(root, 'sw.js');
const sw = await readFile(swPath, 'utf8');
if (!sw.includes('__BUILD_ID__')) throw new Error('Service worker build marker is missing.');
await writeFile(swPath, sw.replace('__BUILD_ID__', buildId));
console.log(`PWA cache version: ${buildId}`);
