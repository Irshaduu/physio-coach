import type { Group, Shape } from './body.ts';
import { form, nearness } from './body.ts';
import type { Camera } from './camera.ts';
import { along, curve } from './hull.ts';
import { THINGS } from './look.ts';
import { add, cross, dot, mul, spin, sub, unit, type V } from './math.ts';
import { between, type Place } from './pose.ts';
import { type Joints, placeOf, type Side } from './skeleton.ts';

export type Material = keyof typeof THINGS;

type Still =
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
  /**
   * A towel from one end to the other, through the hands that hold it. `wrung`: it gets folds as
   * soon as the two hands turn against each other.
   */
  | { towel: Place[]; wrung?: true; width?: number; near?: number }
  /** A full water bottle in this closed hand, as a small weight. It turns with the hand. */
  | { bottle: Side; near?: number }
  | { chair: V; turned?: number; high?: number; near?: number }
  /** A bed or a table: the middle of its ground, and its size. */
  | { bed: V; size: V; near?: number }
  | { table: V; size: V; near?: number };

/**
 * What the figure uses, or lies, sits and leans on. Of a thing that moves, `to` says what is
 * different in the last pose.
 */
export type Thing = Still & { to?: Partial<Still> };

const UP: V = [0, 1, 0];

/** A thing at a moment between the first pose (0) and the last one (1). */
export function draw(first: Thing, camera: Camera, at: Joints, t = 0): Group[] {
  const thing = first.to ? between(first, { ...first, ...first.to } as Thing, t) : first;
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
  if ('bottle' in thing) return bottle(camera, at, thing.bottle, near);
  if ('towel' in thing) {
    const places = thing.towel.map((place) => placeOf(at, place));
    const width = thing.width ?? 13;
    const shapes = towel(places.map(camera.see), width);
    if (thing.wrung) shapes.push(...folds(camera, at, width));
    return [{ z: nearness(camera, places) + near, shapes }];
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

/** It goes through the fist, with the cap on the thumb's side. */
function bottle(camera: Camera, at: Joints, side: Side, near: number): Group[] {
  const [wrist, grip] = [at[`wrist${side}`], at[`grip${side}`]];
  const ahead = unit(sub(at[`palm${side}`], wrist));
  const thumb = mul(unit(cross(ahead, sub(grip, wrist))), side === 'R' ? 1 : -1);
  const part = (from: number, to: number, r: number, of: Material) =>
    form(
      camera,
      [from, to].map((far) => ({ p: add(grip, mul(thumb, far)), r })),
      THINGS[of],
    );
  const cap = part(0.095, 0.107, 0.0135, 'cloth');
  const z = camera.see(grip).z + near;
  const whole = { z, shapes: [...cap, ...part(-0.075, 0.07, 0.027, 'ball')] };
  // Seen from one end, that half is in front of the fingers.
  const towards = dot(thumb, camera.to);
  if (Math.abs(towards) < 0.35) return [whole];
  const half =
    towards > 0 ? [...part(0.05, 0.07, 0.027, 'ball'), ...cap] : part(-0.075, -0.05, 0.027, 'ball');
  return [whole, { z: z + 0.14, shapes: half }];
}

type Spot = { x: number; y: number };

/** A strip of cloth with straight ends, and two stripes across each of them. */
function towel(points: Spot[], width: number): Shape[] {
  const { light, edge } = THINGS.cloth;
  const half = width / 2;
  const ends = [points, points.toReversed()].map(([end, next]) => {
    const { x, y } = end as Spot;
    const [a, b] = [x - (next as Spot).x, y - (next as Spot).y];
    const far = Math.hypot(a, b) || 1;
    // A line across the towel, so far from its end.
    return (out: number, wide: number) =>
      [wide, -wide].map((side) => ({
        x: x + (a * out - b * side) / far,
        y: y + (b * out + a * side) / far,
      }));
  });
  const hems = ends.map((across) =>
    along([...across(half, half), ...across(0, half).toReversed()], true),
  );
  const d = curve(points);
  return [
    ...hems.map((hem): Shape => ({ d: hem, line: edge, width: 2.4, opacity: 0.6 })),
    { d, line: edge, width: width + 2.4, opacity: 0.6 },
    { d, line: light, width },
    ...hems.map((hem): Shape => ({ d: hem, fill: light })),
    ...ends.flatMap((across) =>
      [half - 3, half - 6.5].map(
        (out): Shape => ({ d: curve(across(out, half - 1)), line: THINGS.ball.light, width: 1.8 }),
      ),
    ),
  ];
}

/** The folds between the hands lean the more, the further the hands have turned. */
function folds(camera: Camera, at: Joints, width: number): Shape[] {
  const [a, b] = [sub(at.wristR, at.gripR), sub(at.wristL, at.gripL)];
  const twist = Math.atan2(dot(unit(sub(at.gripL, at.gripR)), cross(a, b)), dot(a, b));
  const [from, to] = [camera.see(at.gripR), camera.see(at.gripL)];
  const [x, y] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(x, y) || 1;
  const half = width / 2 / far;
  return [0.24, 0.37, 0.5, 0.63, 0.76].map((part) => {
    const lean = half * twist;
    const spot = (side: number) => ({
      x: from.x + x * (part + side * lean) - y * side * half,
      y: from.y + y * (part + side * lean) + x * side * half,
    });
    return {
      d: curve([spot(-0.9), spot(0.9)]),
      line: THINGS.cloth.edge,
      width: 1.6,
      opacity: Math.min(0.8, Math.abs(twist) * 0.6) + 0.01,
    };
  });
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
