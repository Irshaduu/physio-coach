/**
 * Writes the still picture of every ready-made exercise to public/library. Run it after changing a
 * pose: npm run draw. A test compares the files with the poses.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { svg } from '../src/figure/paint.ts';
import { still } from '../src/figure/scene.ts';
import { SCENES } from '../src/figure/scenes/index.ts';

const FOLDER = new URL('../public/library/', import.meta.url);
mkdirSync(FOLDER, { recursive: true });
for (const file of readdirSync(FOLDER)) rmSync(new URL(file, FOLDER));
let size = 0;
for (const [slug, scene] of Object.entries(SCENES)) {
  const file = svg(still(scene));
  size += file.length;
  writeFileSync(new URL(`${slug}.svg`, FOLDER), file);
}
console.log(`${Object.keys(SCENES).length} pictures, ${Math.round(size / 1024)} KB`);
