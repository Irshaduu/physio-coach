import { body, type Group, type Limb, type Shape } from './body.ts';
import { type Camera, camera, METRE, type View } from './camera.ts';
import { band, curve } from './hull.ts';
import { LOOKS } from './look.ts';
import { add, cos, mix, mul, sin, type V } from './math.ts';
import { between, type JointName, type Place, type Pose } from './pose.ts';
import { type Joints, placeOf, type Skeleton, solve } from './skeleton.ts';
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
  /** How long once there and back, or once around, takes, in milliseconds. People copy it. */
  pace?: number;
  /** Around the other way after half of the time. */
  turns?: true;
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

/** `both`: points in both directions. */
export type Arrow = { both?: boolean } & (
  | {
      joint: JointName;
      /** How far beside the real way it is drawn, in metres: to the right and up. */
      beside?: readonly [right: number, up: number];
      /** Which part of the way, from 0 to 1. */
      from?: number;
      to?: number;
    }
  /** A way of its own, where no joint moves, as when the head turns or a hand presses. */
  | { way: readonly [from: Place, to: Place] | readonly [from: Place, over: Place, to: Place] }
  /** A circle around a place: it starts at this angle (0 right, 90 up) and turns against the clock. */
  | { around: Place; r: number; start: number; turn: number }
);

export type Picture = {
  shapes: Shape[];
  box: readonly [x: number, y: number, w: number, h: number];
};

/** How wide a picture is, compared with its height. */
const RATIO = 4 / 3;

/** The scene at a moment between the first pose (0) and the last one (1), seen `turn` degrees on. */
export function picture(scene: Scene, t: number, turn = 0): Picture {
  const { ground, groups, spots, box } = parts(scene, t, turn);
  return { shapes: [...ground, ...groups.flatMap(({ shapes }) => shapes), ...spots], box };
}

const BEHIND = -1; // a mat and a wall: things that lie behind everything

/** The still picture: the held position, a pale trace of the start, and the way between them. */
export function still(scene: Scene): Picture {
  if (scene.poses.length < 2) return picture(scene, 1);
  const { ground, groups, spots, box } = parts(scene, 1, 0);
  const start = parts({ ...scene, things: [], feel: [] }, 0, 0).groups;
  const outline = start
    .flatMap(({ shapes }) => shapes)
    .filter(({ fill }) => fill)
    .map(({ d }) => d)
    .join('');
  const trace: Shape[] = scene.trace === false ? [] : [{ d: outline, fill: 'trace' }];
  const shapesOf = (behind: boolean) =>
    groups.filter(({ z }) => z < BEHIND === behind).flatMap(({ shapes }) => shapes);
  return {
    box,
    shapes: [
      ...ground,
      ...shapesOf(true),
      ...trace,
      ...shapesOf(false),
      ...spots,
      ...arrowsOf(scene),
    ],
  };
}

function parts(scene: Scene, t: number, turn: number) {
  const eye = camera({ ...scene.view, turn: (scene.view?.turn ?? 0) + turn }, scene.frame.wide);
  const skeleton = solve(poseAt(scene, t));
  const groups: Group[] = [
    ...body(skeleton, eye, LOOKS[scene.who ?? 'her'], scene.only),
    ...(scene.things ?? []).flatMap((thing) =>
      // Around a circle there is no last pose for a thing to go to.
      draw(thing, eye, skeleton.at, scene.moves === 'round' ? 0 : t),
    ),
  ];
  groups.sort((a, b) => a.z - b.z);
  return {
    ground: scene.only ? [] : [shadow(skeleton, eye)],
    groups,
    spots: (scene.feel ?? []).map((feel) => glow(feel, skeleton.at, eye)),
    box: frameOf(scene, eye),
  };
}

export function poseAt({ poses, moves }: Scene, t: number): Pose {
  const round = moves === 'round';
  const steps = round ? poses.length : poses.length - 1;
  const place = Math.max(0, Math.min(1, t)) * steps;
  const index = Math.min(steps - 1, Math.floor(place));
  if (index < 0) return poses[0];
  return between(poses[index] as Pose, poses[(index + 1) % poses.length] as Pose, place - index);
}

export function frameOf({ frame, view }: Scene, eye: Camera): Picture['box'] {
  const wide = frame.wide * METRE;
  const high = wide / RATIO;
  const [right, up] = frame.at;
  // Somebody who turns the figure turns it around the middle of the picture.
  const turn = view?.turn ?? 0;
  const middle = eye.see([right * cos(turn), 0, -right * sin(turn)]);
  const x = middle.x - wide / 2;
  const y = middle.y - up * METRE - high / 2;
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
  // Every bone as seen from above, pressed flat. All of them are one path, so none is darker.
  const bones: [JointName, JointName, number][] = [
    ['shoulderL', 'shoulderR', 18],
    ['neck', 'head', 20],
    ['neck', 'chest', 24],
    ['chest', 'hips', 26],
    ...(['L', 'R'] as const).flatMap((side): [JointName, JointName, number][] => [
      [`shoulder${side}`, `elbow${side}`, 10],
      [`elbow${side}`, `wrist${side}`, 9],
      [`wrist${side}`, `palm${side}`, 9],
      [`hip${side}`, `knee${side}`, 15],
      [`knee${side}`, `ankle${side}`, 11],
      [`heel${side}`, `toe${side}`, 8],
    ]),
  ];
  const spot = ([x, , z]: V, r: number) => {
    const place = eye.see([x, 0, z]);
    return { x: place.x, y: place.y / flat, r };
  };
  const d = bones.map(([from, to, r]) => band([spot(at[from], r), spot(at[to], r)], flat)).join('');
  return { d, fill: 'shadow' };
}

function arrowsOf(scene: Scene): Shape[] {
  const eye = camera(scene.view ?? {}, scene.frame.wide);
  const size = scene.frame.wide / 2.1;
  const end = solve(poseAt(scene, 1)).at;
  return (scene.arrows ?? []).flatMap((arrow) => {
    const steps = 'around' in arrow ? 48 : 16;
    const points = Array.from({ length: steps + 1 }, (_, index) => {
      const part = index / steps;
      if ('around' in arrow) {
        const { x, y } = eye.see(placeOf(end, arrow.around));
        const angle = arrow.start + arrow.turn * part;
        return { x: x + arrow.r * METRE * cos(angle), y: y - arrow.r * METRE * sin(angle) };
      }
      if ('way' in arrow) {
        const places = arrow.way.map((place) => placeOf(end, place));
        return eye.see(bow(places, part));
      }
      const { joint, beside = [0, 0], from = 0.08, to = 0.96 } = arrow;
      const { x, y } = eye.see(solve(poseAt(scene, from + (to - from) * part)).at[joint]);
      return { x: x + beside[0] * METRE, y: y - beside[1] * METRE };
    });
    const heads = arrow.both ? [points, points.toReversed()] : [points];
    const lines = [curve(points), ...heads.map((way) => tip(way, size))];
    // A dark line below, or the arrow would be lost on a light wall or shirt.
    return [
      ...lines.map((d) => ({ d, line: 'under', width: 8.5 * size })),
      ...lines.map((d) => ({ d, line: 'arrow', width: 5 * size })),
    ];
  });
}

/** A place on the bow from the first to the last place, which goes through the one between them. */
function bow(places: readonly V[], t: number): V {
  const [from, to] = [places[0], places.at(-1)] as [V, V];
  const over = places.length > 2 ? (places[1] as V) : mix(from, to, 0.5);
  return add(
    add(mul(from, (1 - t) * (1 - 2 * t)), mul(over, 4 * t * (1 - t))),
    mul(to, t * (2 * t - 1)),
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
