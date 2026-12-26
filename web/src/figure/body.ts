import type { Camera } from './camera.ts';
import { hand } from './hand.ts';
import { headOf } from './head.ts';
import { band, type Disc } from './hull.ts';
import type { Look, Tone } from './look.ts';
import { dot, go, mix, mul, sub, unit, type V } from './math.ts';
import type { Side, Skeleton } from './skeleton.ts';

/**
 * One coloured piece of the picture. A colour is a value, or one of the paints of the picture:
 * `glow`, `arrow`, `trace` and `shadow`.
 */
export type Shape = {
  d: string;
  fill?: string;
  line?: string;
  width?: number;
  opacity?: number;
  /** Of a glow: where its middle is. */
  disc?: Disc;
};
/** Pieces that belong together, and how near they are. The nearest is drawn last. */
export type Group = { z: number; shapes: Shape[] };

/** A round spot of the body, and how far it is along its limb (0 to 1). */
export type Ball = { p: V; r: number; t?: number };

/**
 * A soft form: dark below, light above. The dark part starts a little after the joint, and the line
 * around it even later, so that two parts of a limb look like one.
 */
export function form(
  { disc, line: thick }: Camera,
  balls: Ball[],
  { light, shade, edge }: Tone,
  { line = 1, base = 0, edgeFrom = 0 }: { line?: number; base?: number; edgeFrom?: number } = {},
): Shape[] {
  const discs = balls.map(({ p, r }) => disc(p, r));
  const from = (start: number) =>
    band(start ? discs.filter((_, index) => (balls[index]?.t ?? 1) >= start) : discs);
  const lit = discs.map(({ x, y, r }) => ({ x: x - r * 0.15, y: y - r * 0.17, r: r * 0.79 }));
  const shapes: Shape[] = [];
  if (line) shapes.push({ d: from(edgeFrom), line: edge, width: thick, opacity: 0.5 * line });
  shapes.push({ d: from(base), fill: shade }, { d: band(lit), fill: light });
  return shapes;
}

export const nearness = ({ see }: Camera, places: V[]) =>
  places.reduce((sum, place) => sum + see(place).z, 0) / places.length;

/**
 * How near the second bone of a limb is. As long as the limb is almost straight, it is drawn after
 * the first one, also when somebody looks at it from above.
 */
function after(camera: Camera, first: [V, V], second: [V, V]): number {
  const own = nearness(camera, second) + 0.015;
  const straight = dot(unit(sub(first[1], first[0])), unit(sub(second[1], second[0]))) > 0.4;
  return straight ? Math.max(own, nearness(camera, first) + 0.002) : own;
}

/** Balls between two places, getting thinner or thicker on the way. */
export function between(a: V, b: V, sizes: number[], from = 0, to = 1): Ball[] {
  return sizes.map((r, index) => {
    const t = from + ((to - from) * index) / Math.max(1, sizes.length - 1);
    return { p: mix(a, b, t), r, t };
  });
}

export type Limb = `${'arm' | 'hand' | 'leg' | 'foot'}${Side}`;

/** The whole figure, or only some of its limbs for a picture from close by. */
export function body(skeleton: Skeleton, camera: Camera, look: Look, only?: readonly Limb[]) {
  const groups: Group[] = only
    ? []
    : [torso(skeleton, camera, look), headOf(skeleton, camera, look)];
  for (const side of ['L', 'R'] as const) {
    const limb = (name: 'arm' | 'leg', end: 'hand' | 'foot', parts: Group[]) => {
      if (!only || only.includes(`${name}${side}`)) groups.push(...parts);
      else if (only.includes(`${end}${side}`)) groups.push(...parts.slice(1)); // without its top
    };
    limb('leg', 'foot', leg(skeleton, camera, look, side));
    limb('arm', 'hand', arm(skeleton, camera, look, side));
  }
  return groups;
}

function torso({ at, frames, belly: air }: Skeleton, camera: Camera, look: Look): Group {
  const { hips, waist, chest, top } = frames;
  const pair = (from: V, left: V, wide: number, r: number): Ball[] => [
    { p: go(from, [left, wide]), r },
    { p: go(from, [left, -wide]), r },
  ];
  const seat = go(at.hips, [hips.u, -0.02], [hips.f, -0.012]);
  const shorts = [
    ...pair(seat, hips.l, 0.082, 0.096),
    ...pair(go(at.hips, [hips.u, 0.05]), hips.l, 0.07, 0.086),
  ];
  const belly = [
    ...pair(go(at.hips, [hips.u, 0.04]), hips.l, 0.074, 0.092),
    ...pair(at.waist, waist.l, 0.056, 0.082),
    ...(air
      ? pair(go(at.waist, [waist.u, -0.02], [waist.f, 0.05 * air]), waist.l, 0.03, 0.075)
      : []),
  ];
  const ribs = [
    ...pair(at.waist, waist.l, 0.056, 0.082),
    ...pair(go(at.chest, [chest.u, 0.01]), chest.l, 0.07, 0.094),
  ];
  const shoulders = [
    ...pair(at.chest, chest.l, 0.068, 0.094),
    ...pair(go(at.chest, [top.u, 0.07], [top.f, 0.01]), top.l, 0.078, 0.09),
    { p: go(at.shoulderL, [top.u, -0.006]), r: 0.056 },
    { p: go(at.shoulderR, [top.u, -0.006]), r: 0.056 },
  ];
  const shirt = [belly, ribs, shoulders].map((balls) => form(camera, balls, look.shirt));
  const trunks = form(camera, shorts, look.shorts);
  return {
    z: nearness(camera, [at.hips, at.waist, at.chest]),
    // First every line, then every dark part, then every light one: the whole shirt is one form.
    shapes: [
      ...trunks,
      ...[0, 1, 2].flatMap((layer) => shirt.flatMap((part) => part[layer] ?? [])),
    ],
  };
}

/** Far arms and legs are darker, so that nobody takes them for the near ones. */
function isFar({ at }: Skeleton, camera: Camera, joint: V): boolean {
  return camera.see(joint).z < camera.see(at.waist).z - 0.05;
}

function leg(skeleton: Skeleton, camera: Camera, look: Look, side: Side): Group[] {
  const { at, feet, knees, frames } = skeleton;
  const [hip, knee, ankle] = [at[`hip${side}`], at[`knee${side}`], at[`ankle${side}`]];
  const far = isFar(skeleton, camera, hip);
  const skin = far ? look.far : look.skin;
  const shorts = far ? look.shortsFar : look.shorts;
  const calf = go(mix(knee, ankle, 0.3), [knees[side], -0.012]);
  const { up, along } = feet[side];
  const heel = go(at[`heel${side}`], [up, 0.004]);
  const ball = at[`ball${side}`];
  const toe = go(at[`toe${side}`], [up, -0.006]);
  const inside = mul(frames.hips.l, side === 'L' ? -1 : 1);
  const foot: Ball[] = [
    { p: go(ankle, [up, -0.004]), r: 0.035, t: 0 },
    { p: heel, r: 0.034, t: 0.5 },
    { p: go(mix(ankle, ball, 0.42), [up, 0.002], [along, 0.01]), r: 0.032, t: 0.5 },
    { p: go(ball, [inside, 0.012]), r: 0.027, t: 1 },
    { p: go(ball, [inside, -0.012]), r: 0.025, t: 1 },
  ];
  const toes: Ball[] = [
    { p: go(ball, [inside, 0.01]), r: 0.025, t: 0 },
    { p: go(ball, [inside, -0.01]), r: 0.023, t: 0 },
    { p: go(toe, [inside, 0.012]), r: 0.018, t: 1 },
    { p: go(toe, [inside, -0.012], [along, -0.012]), r: 0.015, t: 1 },
  ];
  const low = after(camera, [hip, knee], [knee, ankle]);
  return [
    {
      z: nearness(camera, [hip, knee]),
      shapes: [
        ...form(camera, between(hip, knee, [0.082, 0.076, 0.068, 0.06, 0.056]), skin),
        ...form(camera, between(hip, knee, [0.094, 0.0925, 0.091, 0.088, 0.085], 0, 0.52), shorts, {
          base: 0.2,
          edgeFrom: 0.35,
        }),
      ],
    },
    {
      z: low,
      shapes: form(
        camera,
        [
          { p: knee, r: 0.056, t: 0 },
          { p: go(mix(knee, ankle, 0.14), [knees[side], -0.004]), r: 0.054, t: 0.14 },
          { p: calf, r: 0.055, t: 0.3 },
          { p: go(mix(knee, ankle, 0.5), [knees[side], -0.009]), r: 0.05, t: 0.5 },
          { p: ankle, r: 0.035, t: 1 },
        ],
        skin,
        { base: 0.1, edgeFrom: 0.4 },
      ),
    },
    {
      z: Math.max(nearness(camera, [ankle, ball]) + 0.02, low - 0.05 + 0.055),
      shapes: [
        ...form(camera, foot, skin, { base: 0.4, edgeFrom: 0.4 }),
        ...form(camera, toes, skin, { base: 0.5, edgeFrom: 0.9 }),
      ],
    },
  ];
}

function arm(skeleton: Skeleton, camera: Camera, look: Look, side: Side): Group[] {
  const { at, hands } = skeleton;
  const [shoulder, elbow, wrist] = [at[`shoulder${side}`], at[`elbow${side}`], at[`wrist${side}`]];
  const far = isFar(skeleton, camera, shoulder);
  const skin = far ? look.far : look.skin;
  const sleeve = far ? look.shirtFar : look.shirt;
  const low = after(camera, [shoulder, elbow], [elbow, wrist]) + 0.02;
  return [
    {
      z: nearness(camera, [shoulder, elbow]) + 0.02,
      shapes: [
        ...form(camera, between(shoulder, elbow, [0.05, 0.048, 0.045, 0.04]), skin),
        ...form(camera, between(shoulder, elbow, [0.057, 0.0575, 0.0575, 0.057], 0, 0.48), sleeve, {
          base: 0.15,
          edgeFrom: 0.3,
        }),
      ],
    },
    {
      z: low,
      shapes: form(camera, between(elbow, wrist, [0.04, 0.043, 0.041, 0.036, 0.031, 0.026]), skin, {
        base: 0.15,
        edgeFrom: 0.4,
      }),
    },
    ...hand(camera, wrist, hands[side], skin, low),
  ];
}
