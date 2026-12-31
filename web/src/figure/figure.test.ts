/** The library, the poses and the pictures made of them belong together, and a body can do it all. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_PARTS, EXERCISES } from '../library';
import { bestView } from './best-view';
import { camera } from './camera';
import { length, sub, type V } from './math';
import { svg } from './paint';
import { between, type Pose } from './pose';
import { frameOf, picture, type Scene, still } from './scene';
import { SCENES } from './scenes';
import { CHEER, HELLO, HELLO_NEAR } from './scenes/cheer';
import { scenes as PARTS, SPOTS } from './scenes/parts';
import { BODY, placeOf, type Skeleton, solve } from './skeleton';

const FOLDER = 'public/library';
/** Every picture that `npm run draw` makes, by the name of its file. */
const DRAWN: Record<string, Scene> = {
  ...SCENES,
  ...Object.fromEntries(Object.entries(PARTS).map(([part, scene]) => [`part-${part}`, scene])),
  jessie: HELLO_NEAR,
};
const ALL = Object.entries({ ...DRAWN, cheer: CHEER, hello: HELLO });

const TENTHS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
/** The whole movement, in tenths from pose to pose. Around a circle also back to the first one. */
function movement({ poses, moves }: Scene): Pose[] {
  const [start, ...rest] = poses;
  const ways = [start, ...rest].map((from, index) => [from, rest[index] ?? start] as const);
  const there = moves === 'round' ? ways : ways.slice(0, -1);
  return [start, ...there.flatMap(([from, to]) => TENTHS.map((t) => between(from, to, t)))];
}
const SOLVED = ALL.map(([name, scene]) => ({
  name,
  scene,
  moments: movement(scene).map((pose) => ({ pose, body: solve(pose) })),
}));

const LIMBS = ['armL', 'armR', 'legL', 'legR'] as const;
type LimbName = (typeof LIMBS)[number];
/** Close-ups show only some limbs. What nobody sees may be anywhere. */
const isSeen = ({ only }: Scene, limb: LimbName) =>
  !only ||
  only.some(
    (each) => each.at(-1) === limb.at(-1) && /arm|hand/.test(each) === limb.startsWith('arm'),
  );

describe('the pictures', () => {
  it('are there for every exercise, and for nothing else', () => {
    expect(Object.keys(SCENES).sort()).toEqual(EXERCISES.map(({ slug }) => slug).sort());
  });

  it('are there for every part of the body', () => {
    const parts = BODY_PARTS.map(({ id }) => id).sort();
    expect(Object.keys(PARTS).sort()).toEqual(parts);
    expect(Object.keys(SPOTS).sort()).toEqual(parts);
  });

  it('move as the exercise does', () => {
    const inLibrary = EXERCISES.map(({ slug, moves }) => [slug, moves]);
    const inScenes = EXERCISES.map(({ slug }) => [slug, SCENES[slug]?.moves]);
    expect(inScenes).toEqual(inLibrary);
  });

  it('in public/library are those of the poses', () => {
    const files = Object.keys(DRAWN).map((name) => `${name}.svg`);
    expect(readdirSync(FOLDER).sort(), 'run npm run draw').toEqual(files.sort());
    const old = Object.entries(DRAWN).filter(
      ([name, scene]) => readFileSync(`${FOLDER}/${name}.svg`, 'utf8') !== svg(still(scene)),
    );
    expect(
      old.map(([name]) => name),
      'these pictures are older than their poses: run npm run draw',
    ).toEqual([]);
  });
});

/** From a tall phone to a phone held sideways, as wide as they are high. */
const STAGES = [0.65, 0.8, 1, 1.15, 4 / 3, 1.5, 1.7, 2, 2.4, 3];

describe('on a stage of any shape', () => {
  const HIGH = 300;
  const FACE = 0.12;
  type Side = 0 | 1;
  const shapes = STAGES.flatMap((shape) =>
    SOLVED.map(({ name, scene, moments }) => {
      const eye = camera(scene.view ?? {}, scene.frame.wide);
      const box = bestView(scene, shape * HIGH, HIGH);
      return { name: `${name} at ${shape.toFixed(2)}`, scene, moments, eye, shape, box };
    }),
  );

  it('the figure is at least as large as in the lists, and often larger', () => {
    const larger = shapes.map(({ name, scene, eye, shape, box }) => {
      const [, , wide, high] = frameOf(scene, eye);
      const inList = Math.min((shape * HIGH) / wide, HIGH / high);
      return { name, by: HIGH / box[3] / inList };
    });
    expect(larger.filter(({ by }) => by < 0.999)).toEqual([]);
    expect(larger.filter(({ by }) => by > 1.2).length).toBeGreaterThan(larger.length / 3);
  });

  it('is not pulled out of shape', () => {
    const wrong = shapes.filter(({ shape, box }) => Math.abs(box[2] / box[3] - shape) > 0.001);
    expect(wrong.map(({ name }) => name)).toEqual([]);
  });

  it('nobody’s face is cut during an exercise', () => {
    const exercises = new Set(Object.values(SCENES));
    const cut = shapes.filter(({ scene, moments, eye, box }) => {
      if (scene.only || !exercises.has(scene)) return false; // from close by there is no face
      return moments.some(({ body }) => {
        const { x, y, r } = eye.disc(body.at.head, FACE);
        const at = [x, y];
        const sides = [0, 1] as const;
        const first = (side: Side) => (at[side] as number) - r - (box[side] as number);
        const last = (side: Side) => first(side) + 2 * r - (box[side + 2] as number);
        const isThere = sides.every((side) => first(side) >= -1 && last(side) <= 1);
        const isAway = sides.some((side) => first(side) + 2 * r <= 1 || last(side) - 2 * r >= -1);
        return !isThere && !isAway;
      });
    });
    expect(cut.map(({ name }) => name)).toEqual([]);
  });
});

describe('the figure', () => {
  it('has a place for every joint, all the time, and every line of the picture is a line', () => {
    const lost = SOLVED.filter(({ moments }) =>
      moments.some(({ body }) => !numbersOf(body).every(Number.isFinite)),
    );
    expect(lost.map(({ name }) => name)).toEqual([]);
    // Painting takes longer, so only half-way, and seen from the side.
    const broken = ALL.filter(([, scene]) =>
      picture(scene, 0.5, 35).shapes.some(({ d }) => /NaN|Infinity|undefined/.test(d)),
    );
    expect(broken.map(([name]) => name)).toEqual([]);
  });

  it('is told in the same way in every pose where an arm or a leg is, or it would jump', () => {
    const words = ['hand', 'elbow', 'along', 'thumb', 'raise', 'stand', 'ankle', 'knee'];
    const told = (limb: object = {}) => words.filter((word) => word in limb).join(' ');
    const jumps = ALL.flatMap(([name, { poses }]) =>
      LIMBS.filter((limb) => new Set(poses.map((pose) => told(pose[limb]))).size > 1).map(
        (limb) => `${name}: ${limb}`,
      ),
    );
    expect(jumps).toEqual([]);
  });

  it('reaches with every hand and foot the place that it is given', () => {
    // These point with a straight arm to a place further away, on purpose.
    const beyond = ['wrist-stretch-down: armR', 'wrist-stretch-up: armR'];
    const missed = SOLVED.flatMap(({ name, scene, moments }) =>
      LIMBS.filter((limb) => isSeen(scene, limb))
        .filter((limb) => moments.some(({ pose, body }) => miss(pose, body, limb) > 0.01))
        .map((limb) => `${name}: ${limb}`),
    );
    expect(missed.filter((each) => !beyond.includes(each))).toEqual([]);
  });

  it('never sinks into the floor or the mat', () => {
    const sunk = SOLVED.flatMap(({ name, scene, moments }) => {
      if (scene.only) return []; // a hand from close by is on a table, or bends over its edge
      const mat = scene.things?.find((thing) => 'box' in thing && thing.of === 'mat');
      const heights = moments.flatMap(({ body }) =>
        Object.entries(body.at).map(
          ([joint, place]) => place[1] - thick(joint) - groundBelow(place, mat),
        ),
      );
      const deepest = Math.min(...heights);
      return deepest < -0.03 ? [`${name}: ${Math.round(-deepest * 100)} cm`] : [];
    });
    expect(sunk).toEqual([]);
  });
});

/** How thick the body is around each joint, in metres. */
const THICK: Record<string, number> = {
  ...{ hips: 0.09, waist: 0.08, chest: 0.095, neck: 0.05, head: 0.12 },
  ...{ shoulder: 0.056, elbow: 0.04, wrist: 0.0255, palm: 0.02 },
  ...{ knee: 0.056, ankle: 0.035, heel: 0.034, ball: 0.027, toe: 0.018 },
};
const thick = (joint: string) => THICK[joint.replace(/[LR]$/, '')] ?? 0;

type Mat = NonNullable<Scene['things']>[number] | undefined;
function groundBelow([x, , z]: V, mat: Mat): number {
  if (!mat || !('box' in mat)) return 0;
  const { box, size } = mat;
  const over = Math.abs(x - box[0]) < size[0] / 2 && Math.abs(z - box[2]) < size[2] / 2;
  return over ? box[1] + size[1] : 0;
}

/** How far the wrist or the ankle is from the place that the pose gives it. */
function miss(pose: Pose, { at }: Skeleton, limb: LimbName): number {
  const told = pose[limb];
  const side = limb.at(-1) as 'L' | 'R';
  if (!told) return 0;
  if ('hand' in told) return length(sub(at[`wrist${side}`], placeOf(at, told.hand)));
  if ('ankle' in told) return length(sub(at[`ankle${side}`], placeOf(at, told.ankle)));
  // A foot that rolls over its toes or its heel has the ankle somewhere else.
  if (!('stand' in told) || told.heel || told.toe) return 0;
  const [x, y, z] = placeOf(at, told.stand);
  return length(sub(at[`ankle${side}`], [x, y + BODY.ankle, z]));
}

/** Every number that the picture is made of. */
function numbersOf({ at, hands, feet, knees }: Skeleton): number[] {
  return [at, hands.L, hands.R, feet.L, feet.R, knees].flatMap((group) =>
    Object.values(group as object).flatMap((value) =>
      Array.isArray(value) || typeof value === 'number' ? value : [],
    ),
  );
}
