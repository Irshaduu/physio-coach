import type { Group, Shape } from './body.ts';
import { form, nearness } from './body.ts';
import type { Camera } from './camera.ts';
import { along, curve } from './hull.ts';
import { THINGS } from './look.ts';
import { add, dot, mul, spin, type V } from './math.ts';
import type { Place } from './pose.ts';
import { type Joints, placeOf } from './skeleton.ts';

export type Material = keyof typeof THINGS;

/** What the figure uses, or lies, sits and leans on. */
export type Thing =
  | {
      /** A box: the middle of its ground, its size (wide, high, deep), and how far it is turned. */
      box: V;
      size: V;
      turned?: number;
      of?: Material;
      /** Drawn earlier (-) or later (+) than its place says. */
      near?: number;
    }
  | { roll: [Place, Place]; r: number; of?: Material; near?: number }
  | { ball: Place; r: number; of?: Material; near?: number }
  | { band: Place[]; of?: Material; width?: number; near?: number }
  | { chair: V; turned?: number; high?: number; near?: number }
  /** A bed or a table: the middle of its ground, and its size. */
  | { bed: V; size: V; near?: number }
  | { table: V; size: V; near?: number };

const UP: V = [0, 1, 0];

export function draw(thing: Thing, camera: Camera, at: Joints): Group[] {
  const near = thing.near ?? 0;
  if ('box' in thing)
    return [box(camera, thing.box, thing.size, thing.of ?? 'wood', thing.turned, near)];
  if ('chair' in thing)
    return chair(camera, thing.chair, thing.turned ?? 0, thing.high ?? 0.45, near);
  if ('bed' in thing) return bed(camera, thing.bed, thing.size, near, true);
  if ('table' in thing) return bed(camera, thing.table, thing.size, near, false);
  if ('roll' in thing) {
    const ends = thing.roll.map((place) => placeOf(at, place));
    const balls = ends.map((p) => ({ p, r: thing.r }));
    return [
      {
        z: nearness(camera, ends) + near,
        shapes: form(camera, balls, THINGS[thing.of ?? 'cloth']),
      },
    ];
  }
  if ('ball' in thing) {
    const p = placeOf(at, thing.ball);
    const shapes = form(camera, [{ p, r: thing.r }], THINGS[thing.of ?? 'ball']);
    return [{ z: camera.see(p).z + near, shapes }];
  }
  const places = thing.band.map((place) => placeOf(at, place));
  const { light, edge } = THINGS[thing.of ?? 'band'];
  const d = curve(places.map(camera.see));
  const width = thing.width ?? 7;
  return [
    {
      z: nearness(camera, places) + near,
      shapes: [
        { d, line: edge, width: width + 2.4, opacity: 0.6 },
        { d, line: light, width },
      ],
    },
  ];
}

/** The sides of a box that can be seen, the top one the lightest. */
function box(
  camera: Camera,
  [x, y, z]: V,
  [wide, high, deep]: V,
  of: Material,
  turned = 0,
  near = 0,
): Group {
  const { light, shade, edge } = THINGS[of];
  const across = spin([1, 0, 0], UP, turned);
  const front = spin([0, 0, 1], UP, turned);
  const middle: V = [x, y + high / 2, z];
  const sides: { out: V; one: V; two: V; far: number; a: number; b: number }[] = [
    { out: UP, one: across, two: front, far: high / 2, a: wide / 2, b: deep / 2 },
    { out: front, one: across, two: UP, far: deep / 2, a: wide / 2, b: high / 2 },
    { out: across, one: front, two: UP, far: wide / 2, a: deep / 2, b: high / 2 },
  ];
  const shapes = sides.flatMap(({ out, one, two, far, a, b }, index): Shape[] => {
    const seen = dot(out, camera.to);
    if (Math.abs(seen) < 0.01) return [];
    const centre = add(middle, mul(out, seen > 0 ? far : -far));
    const corners = [
      [a, b],
      [a, -b],
      [-a, -b],
      [-a, b],
    ].map(([p, q]) => camera.see(add(centre, add(mul(one, p as number), mul(two, q as number)))));
    const d = along(corners, true);
    return [
      { d, fill: index === 0 ? light : shade, line: index === 0 ? light : shade, width: 1.5 },
      ...(index === 2 ? [{ d, fill: edge, opacity: 0.22 }] : []),
    ];
  });
  return { z: camera.see(middle).z + near, shapes };
}

function chair(camera: Camera, [x, y, z]: V, turned: number, high: number, near: number): Group[] {
  const place = (right: number, up: number, front: number): V =>
    add([x, y + up, z], spin([right, 0, front], UP, turned));
  const part = (at: V, size: V, more = 0) => box(camera, at, size, 'wood', turned, near + more);
  const legs = [
    [0.19, 0.18],
    [-0.19, 0.18],
    [0.19, -0.18],
    [-0.19, -0.18],
  ].map(([a, b]) => part(place(a as number, 0, b as number), [0.035, high - 0.04, 0.035], -0.02));
  return [
    ...legs,
    part(place(0, high - 0.045, 0), [0.44, 0.045, 0.42]),
    part(place(0.18, high, -0.2), [0.035, 0.42, 0.03], -0.01),
    part(place(-0.18, high, -0.2), [0.035, 0.42, 0.03], -0.01),
    part(place(0, high + 0.24, -0.2), [0.4, 0.17, 0.028], -0.01),
  ];
}

function bed(
  camera: Camera,
  [x, y, z]: V,
  [wide, high, deep]: V,
  near: number,
  soft: boolean,
): Group[] {
  const legs = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([a, b]) =>
    box(
      camera,
      [x + (a as number) * (wide / 2 - 0.05), y, z + (b as number) * (deep / 2 - 0.05)],
      [0.05, high - 0.05, 0.05],
      'wood',
      0,
      near - 0.3,
    ),
  );
  if (!soft)
    return [...legs, box(camera, [x, y + high - 0.045, z], [wide, 0.045, deep], 'wood', 0, near)];
  return [
    ...legs,
    box(camera, [x, y + high - 0.14, z], [wide, 0.05, deep], 'wood', 0, near - 0.05),
    box(camera, [x, y + high - 0.09, z], [wide - 0.02, 0.09, deep - 0.02], 'mat', 0, near),
  ];
}
