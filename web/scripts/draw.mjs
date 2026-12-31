/**
 * Writes the still picture of every ready-made exercise to public/library, one of every part of the body
 * for own exercises without a photo, and Jessie for her button. Run it after changing a pose:
 * npm run draw. A test compares the files with the poses.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { svg } from '../src/figure/paint.ts';
import { still } from '../src/figure/scene.ts';
import { HELLO_NEAR } from '../src/figure/scenes/cheer.ts';
import { SCENES } from '../src/figure/scenes/index.ts';
import { scenes as parts } from '../src/figure/scenes/parts.ts';

const FOLDER = new URL('../public/library/', import.meta.url);
mkdirSync(FOLDER, { recursive: true });
for (const file of readdirSync(FOLDER)) rmSync(new URL(file, FOLDER));
const all = { ...SCENES, jessie: HELLO_NEAR };
for (const [part, scene] of Object.entries(parts)) all[`part-${part}`] = scene;
let size = 0;
for (const [name, scene] of Object.entries(all)) {
  const file = svg(still(scene));
  size += file.length;
  writeFileSync(new URL(`${name}.svg`, FOLDER), file);
}
console.log(`${Object.keys(all).length} pictures, ${Math.round(size / 1024)} KB`);
