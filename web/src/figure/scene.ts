import { body, type Group, type Limb, type Shape } from './body.ts';
import { type Camera, camera, METRE, type View } from './camera.ts';
import { band, curve } from './hull.ts';
import { LOOKS } from './look.ts';
import { add, mix, type V } from './math.ts';
import { between, type JointName, type Pose } from './pose.ts';
import { type Joints, type Skeleton, solve } from './skeleton.ts';
import { draw, type Thing } from './things.ts';

/** An exercise as a picture: from where it is seen, what is needed, and the poses it goes through. */
export type Scene = {
  /** From the start position to the one that is held. */
  poses: readonly [start: Pose, ...more: Pose[]];
  /**
   * How it goes on while the seconds count. Without it, the last pose is held. `back`: there and
   * back again. `round`: through all poses and from the last one to the first. `slow`: from the
   * first to the last pose, as long as the seconds count. The same as in shared/library.
   */
  moves?: 'back' | 'round' | 'slow';
  /** The part of the scene to show: its middle, and how much of its width, in metres. */
  frame: { at: readonly [x: number, y: number]; wide: number };
  view?: View;
  who?: keyof typeof LOOKS;
  /** Shows only these limbs, for hands and feet from close by. */
  only?: readonly Limb[];
  things?: readonly Thing[];
  /** Where the exercise is felt. */
  feel?: readonly Feel[];
  /** The joints whose way is drawn as an arrow. */
  arrows?: readonly Arrow[];
  /** false: no pale trace of the start position in the still picture. */
  trace?: false;
};

/** A joint, or a place on the way `to` another one (`part` of it), and the size of the spot. */
export type Feel = { joint: JointName; to?: JointName; part?: number; plus?: V; r: number };

export type Arrow = {
  joint: JointName;
  /** How far beside the real way it is drawn, in metres: to the right and up. */
  beside?: readonly [right: number, up: number];
  /** Which part of the way, from 0 to 1. */
  from?: number;
  to?: number;
  /** Points in both directions. */
  both?: boolean;
};

export type Picture = {
  shapes: Shape[];
  box: readonly [x: number, y: number, w: number, h: number];
};

/** How wide a picture is, compared with its height. */
export const RATIO = 4 / 3;

/** The scene at a moment between the first pose (0) and the last one (1), seen `turn` degrees on. */
export function picture(scene: Scene, t: number, turn = 0): Picture {
  const eye = camera({ ...scene.view, turn: (scene.view?.turn ?? 0) + turn }, scene.frame.wide);
  const skeleton = solve(poseAt(scene, t));
  const groups: Group[] = [
    ...body(skeleton, eye, LOOKS[scene.who ?? 'her'], scene.only),
    ...(scene.things ?? []).flatMap((thing) => draw(thing, eye, skeleton.at)),
  ];
  groups.sort((a, b) => a.z - b.z);
  return {
    shapes: [
      ...(scene.only ? [] : [shadow(skeleton, eye)]),
      ...groups.flatMap((group) => group.shapes),
      ...(scene.feel ?? []).map((feel) => glow(feel, skeleton.at, eye)),
    ],
    box: frameOf(scene, eye),
  };
}

/** The still picture: the held position, a pale trace of the start, and the way between them. */
export function still(scene: Scene): Picture {
  const end = picture(scene, 1);
  if (scene.poses.length < 2) return end;
  const start = picture({ ...scene, things: [], feel: [] }, 0).shapes;
  const outline = start
    .filter(({ fill }) => fill && fill !== 'shadow')
    .map(({ d }) => d)
    .join('');
  const trace: Shape[] = scene.trace === false ? [] : [{ d: outline, fill: 'trace' }];
  return { box: end.box, shapes: [...trace, ...end.shapes, ...arrowsOf(scene)] };
}

function poseAt({ poses, moves }: Scene, t: number): Pose {
  const round = moves === 'round';
  const steps = round ? poses.length : poses.length - 1;
  const place = Math.max(0, Math.min(1, t)) * steps;
  const index = Math.min(steps - 1, Math.floor(place));
  if (index < 0) return poses[0];
  return between(poses[index] as Pose, poses[(index + 1) % poses.length] as Pose, place - index);
}

function frameOf({ frame }: Scene, eye: Camera): Picture['box'] {
  const wide = frame.wide * METRE;
  const high = wide / RATIO;
  const middle = eye.see([0, 0, 0]);
  const x = middle.x + frame.at[0] * METRE - wide / 2;
  const y = middle.y - frame.at[1] * METRE - high / 2;
  return [Math.round(x), Math.round(y), Math.round(wide), Math.round(high)];
}

/** A warm spot over the part that works or is stretched. */
function glow(
  { joint, to, part = 0.5, plus = [0, 0, 0], r }: Feel,
  at: Joints,
  eye: Camera,
): Shape {
  const place = add(to ? mix(at[joint], at[to], part) : at[joint], plus);
  return { d: band([eye.disc(place, r)]), fill: 'glow', disc: eye.disc(place, r) };
}

/** What the figure darkens on the floor. */
function shadow({ at }: Skeleton, eye: Camera): Shape {
  const flat = Math.max(0.05, eye.to[1]);
  // The outline as seen from above, pressed flat: its arcs become parts of ellipses.
  const spots = Object.values(at).map(([x, , z]) => {
    const spot = eye.see([x, 0, z]);
    return { x: spot.x, y: spot.y / flat, r: 14 };
  });
  return { d: band(spots, flat), fill: 'shadow' };
}

function arrowsOf(scene: Scene): Shape[] {
  const eye = camera(scene.view ?? {}, scene.frame.wide);
  const size = scene.frame.wide / 2.1;
  return (scene.arrows ?? []).flatMap(
    ({ joint, beside = [0, 0], from = 0.08, to = 0.96, both }) => {
      const points = Array.from({ length: 17 }, (_, index) => {
        const { x, y } = eye.see(solve(poseAt(scene, from + ((to - from) * index) / 16)).at[joint]);
        return { x: x + beside[0] * METRE, y: y - beside[1] * METRE };
      });
      const heads = both ? [points, points.toReversed()] : [points];
      return [curve(points), ...heads.map((way) => tip(way, size))].map((d) => ({
        d,
        line: 'arrow',
        width: 5 * size,
      }));
    },
  );
}

type Spot = { x: number; y: number };

function tip(way: Spot[], size: number): string {
  const [before, end] = [way.at(-4), way.at(-1)] as [Spot, Spot];
  const angle = Math.atan2(end.y - before.y, end.x - before.x);
  const wing = (turn: number) => ({
    x: end.x - 13 * size * Math.cos(angle + turn),
    y: end.y - 13 * size * Math.sin(angle + turn),
  });
  return curve([wing(0.6), end, end, wing(-0.6)]);
}
