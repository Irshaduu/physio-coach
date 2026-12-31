/**
 * Fails when the first load holds too much compressed code. Run it after the build. About 60 KB of it
 * are the 100 exercises: their texts in English, and the poses that the coach shows. They come with the
 * first load, so that every screen works without internet from then on. Whoever speaks another language
 * loads its words, too, so the largest of them counts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 240;
const page = readFileSync('dist/index.html', 'utf8');
const files = [...page.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(
  (match) => match[1],
);
if (files.length < 2) throw new Error('No code found in dist/index.html. Run: npm run build');
const languages = readdirSync('src/text', { withFileTypes: true })
  .filter((each) => each.isDirectory() && each.name !== 'en')
  .map(({ name }) => {
    const file = readdirSync('dist/assets').find((each) => each.startsWith(`${name}-`));
    if (!file) throw new Error(`The words of "${name}" have no file of their own`);
    return [name, sizeOf(`assets/${file}`)];
  })
  .sort((one, other) => other[1] - one[1]);

function sizeOf(file) {
  return gzipSync(readFileSync(`dist/${file}`)).length / 1024;
}

const size = files.reduce((sum, file) => sum + sizeOf(file), 0);
const [name, more] = languages[0];
const whole = size + more;
console.log(
  `First load: ${size.toFixed(1)} KB in English, ${whole.toFixed(1)} KB with the largest other language (${languages.map(([name, size]) => `${name} ${size.toFixed(1)}`).join(', ')}), of ${LIMIT_KB} KB`,
);
if (whole > LIMIT_KB) {
  console.error(`Too much, with "${name}".`);
  process.exit(1);
}
