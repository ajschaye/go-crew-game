import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((item) => item.isFile() && item.name !== 'sw.js')
  .map((item) => (item.parentPath + '/' + item.name).replace(/^dist/, ''))
  .sort();
const source = readFileSync('scripts/cache-worker.js', 'utf8');
const build = createHash('sha256').update(source);
for (const path of files) build.update(path).update(readFileSync('dist' + path));
const cache = 'go-crew-' + build.digest('hex').slice(0, 16);
writeFileSync('dist/sw.js', 'const release=' + JSON.stringify(cache) + ', files=' + JSON.stringify(files) + ';\n' + source);
