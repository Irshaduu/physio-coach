/**
 * Puts drawings side by side into one picture, to look at while drawing them: the start position
 * and the finished picture of each exercise. Needs the Chromium of the whole-app tests.
 *
 *   node scripts/sheet.mjs knee /tmp/knee.png              every exercise of src/figure/scenes/knee.ts
 *   node scripts/sheet.mjs knee /tmp/knee.png bridge step-up       only these
 *   LIGHT=1 …  on a light ground      WIDE=600 …  larger      MIDDLE=1 …  also half-way
 */
import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { svg } from '../src/figure/paint.ts';
import { picture, still } from '../src/figure/scene.ts';

const [part, out, ...only] = process.argv.slice(2);
if (!part || !out) throw new Error('Usage: node scripts/sheet.mjs <part> <file.png> [exercise …]');
const { scenes } = await import(`../src/figure/scenes/${part}.ts`);
const names = only.length ? only : Object.keys(scenes);
const wide = Number(process.env.WIDE ?? 330);
const light = !!process.env.LIGHT;
const ground = light
  ? 'linear-gradient(180deg,#e6f5ee,#cde7db)'
  : 'radial-gradient(circle at 50% 42%,#1f5148 0%,#143831 48%,#0c2420 100%)';

const cells = names.flatMap((name) => {
  const scene = scenes[name];
  if (!scene) throw new Error(`No scene "${name}" in ${part}.ts`);
  const views = [[`${name}: start`, picture(scene, 0)]];
  if (process.env.MIDDLE) views.push([`${name}: middle`, picture(scene, 0.5)]);
  return [...views, [`${name}: still`, still(scene)]];
});
const columns = process.env.MIDDLE ? 3 : 4;
const html = `<body style="margin:0;background:${light ? '#fff' : '#081412'};color:${light ? '#123' : '#dfe'};font:14px sans-serif">
<div style="display:grid;grid-template-columns:repeat(${columns},${wide}px);gap:8px;padding:8px">${cells
  .map(
    ([name, view]) =>
      `<div><div style="height:${wide * 0.75}px;border-radius:16px;overflow:hidden;background:${ground}">${svg(view)}</div>${name}</div>`,
  )
  .join('')}</div></body>`;
const own = '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(own) ? { executablePath: own } : {});
const page = await browser.newPage({ viewport: { width: columns * (wide + 8) + 8, height: 100 } });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${names.length} exercises in ${out}`);
