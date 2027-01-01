import { camera } from './camera.ts';
import type { Disc } from './hull.ts';
import { frameOf, type Picture, poseAt, type Scene } from './scene.ts';
import { solve } from './skeleton.ts';

type Range = readonly [from: number, to: number];
type Area = readonly [across: Range, down: Range];
type Place = readonly [x: number, y: number];

/** How much closer than the frame at most: a chair or a wall beside the body belongs to the picture. */
const closest = ({ things }: Scene) => (things?.length ? 4 / 3 : 2);
const HEAD = 0.24; // metres around its middle: with the hair, and a little air
const LIMB = 0.09;

/**
 * Which part of a scene to show on a stage of this shape. Its own frame is made for pictures of 4 to
 * 3. Somebody who stands needs less of its width, and somebody who lies less of its height, so on
 * another shape the figure can be larger. A face is never cut: it is all there, or not at all.
 */
export function bestView(scene: Scene, wide: number, high: number): Picture['box'] {
  const { frame, need, head } = reachOf(scene);
  const least = (axis: 0 | 1) => Math.max(size(need[axis]), size(frame[axis]) / closest(scene));
  const scale = Math.max(least(0) / wide, least(1) / high);
  const shown: Place = [wide * scale, high * scale];
  const start = (axis: 0 | 1) => {
    const [from, to] = frame[axis];
    if (shown[axis] >= to - from) return (from + to - shown[axis]) / 2;
    // Closer than the frame: around the body, and still inside the frame.
    const [first, last] = need[axis];
    return between(from, (first + last - shown[axis]) / 2, to - shown[axis]);
  };
  const at: Place = [start(0), start(1)];
  return [...(head ? besideFace(at, shown, { frame, need, head }) : at), ...shown];
}

const size = ([from, to]: Range) => to - from;
const between = (least: number, value: number, most: number) =>
  Math.max(least, Math.min(most, value));

/** Moves on until the head is all there. Where that is too far, it stays as far away as in the frame. */
function besideFace(at: Place, shown: Place, { frame, need, head }: Seen): Place {
  const holds = (place: Place, what: Area) =>
    what.every(([from, to], axis) => {
      const edge = place[axis as 0 | 1];
      return from > edge - 1 && to < edge + shown[axis as 0 | 1] + 1;
    });
  const sees = head.every(([from, to], axis) => {
    const edge = at[axis as 0 | 1];
    return to > edge && from < edge + shown[axis as 0 | 1];
  });
  if (!sees || holds(at, head)) return at;
  const onto = (axis: 0 | 1) => between(head[axis][1] - shown[axis], at[axis], head[axis][0]);
  const all: Place = [onto(0), onto(1)];
  if (holds(all, head) && holds(all, need)) return all;
  const beside = (axis: 0 | 1) => {
    const middle = (head[axis][0] + head[axis][1]) / 2;
    if (middle < frame[axis][0]) return frame[axis][0];
    return middle > frame[axis][1] ? frame[axis][1] - shown[axis] : at[axis];
  };
  return [beside(0), beside(1)];
}

type Seen = { frame: Area; need: Area; head: Area };
type Reach = Omit<Seen, 'head'> & { head: Area | null };
const known = new WeakMap<Scene, Reach>();

/** Where the body is during the whole exercise, as far as the frame shows it, and where its head is. */
function reachOf(scene: Scene): Reach {
  const old = known.get(scene);
  if (old) return old;
  const eye = camera(scene.view ?? {}, scene.frame.wide);
  const [left, top, wide, high] = frameOf(scene, eye);
  const frame: Area = [
    [left, left + wide],
    [top, top + high],
  ];
  const face: Disc[] = [];
  const body: Disc[] = [];
  const steps = 2 * scene.poses.length;
  for (let step = 0; step <= steps; step++) {
    const { at } = solve(poseAt(scene, step / steps));
    face.push(eye.disc(at.head, HEAD), eye.disc(at.neck, LIMB));
    for (const place of Object.values(at)) body.push(eye.disc(place, LIMB));
  }
  const [[x0, x1], [y0, y1]] = frame;
  const inFrame = ({ x, y }: Disc) => x > x0 && x < x1 && y > y0 && y < y1;
  // From close by, only some limbs are drawn, and the frame is made for them.
  const [across, down] = scene.only ? frame : around([...body, ...face].filter(inFrame));
  const reach: Reach = {
    frame,
    need: [
      [Math.max(x0, across[0]), Math.min(x1, across[1])],
      [Math.max(y0, down[0]), Math.min(y1, down[1])],
    ],
    head: scene.only ? null : around(face),
  };
  known.set(scene, reach);
  return reach;
}

function around(discs: Disc[]): Area {
  return [
    [Math.min(...discs.map(({ x, r }) => x - r)), Math.max(...discs.map(({ x, r }) => x + r))],
    [Math.min(...discs.map(({ y, r }) => y - r)), Math.max(...discs.map(({ y, r }) => y + r))],
  ];
}
