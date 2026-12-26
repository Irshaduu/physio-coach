/**
 * Fails when the first load holds too much compressed code. Run it after the build. About 80 KB of
 * it are the 100 exercises: their texts in two languages, and the poses that the coach shows. They
 * come with the first load, so that every screen works without internet from then on.
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 240;
const page = readFileSync('dist/index.html', 'utf8');
const files = [...page.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(
  (match) => match[1],
);
if (files.length < 2) throw new Error('No code found in dist/index.html. Run: npm run build');

const size =
  files.reduce((sum, file) => sum + gzipSync(readFileSync(`dist/${file}`)).length, 0) / 1024;
console.log(`First load: ${size.toFixed(1)} KB of ${LIMIT_KB} KB, in ${files.length} files`);
if (size > LIMIT_KB) process.exit(1);
