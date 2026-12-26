import { type Ball, form, type Group, nearness, type Shape } from './body.ts';
import type { Camera } from './camera.ts';
import { band, curve } from './hull.ts';
import type { Tone } from './look.ts';
import { add, cos, dot, go, length, mul, sin, square, sub, unit, type V } from './math.ts';
import type { Bones, Fingers, InHand } from './pose.ts';
import type { HandFrame } from './skeleton.ts';

/** Where each finger starts, how long and thick it is, and how it spreads. Index to little finger. */
const FINGERS = [
  { out: 0.0265, far: 0.084, long: 0.076, thick: 0.0099, fan: 6 },
  { out: 0.0088, far: 0.087, long: 0.085, thick: 0.0102, fan: 1 },
  { out: -0.0088, far: 0.084, long: 0.079, thick: 0.0098, fan: -4 },
  { out: -0.0255, far: 0.077, long: 0.062, thick: 0.0086, fan: -10 },
] as const;
const PARTS = [0.46, 0.3, 0.24];
const THUMB = [0.042, 0.033, 0.027];
const FROM: InHand = [0.022, 0.021, 0.006];

/** How far the three joints of a finger bend for a hand that closes by so much (0 to 1). */
const closed = (fist: number): Bones => [82 * fist + 5, 98 * fist + 7, 62 * fist + 4];

/** The way of a finger through the hand: the places of its four joints. */
function finger(index: number, [one, two, three]: Bones, spread: number): InHand[] {
  const { out, far, long, fan } = FINGERS[index] as (typeof FINGERS)[number];
  const aside = fan * (spread * 2 - 0.35) * (1 - Math.min(1, one / 80));
  const places: InHand[] = [[far, out, 0]];
  let bend = 0;
  for (const [bone, by] of [one, two, three].entries()) {
    bend += by;
    const size = long * (PARTS[bone] as number);
    const [x, y, z] = places[bone] as InHand;
    places.push([
      x + size * cos(bend) * cos(aside),
      y + size * cos(bend) * sin(aside),
      z + size * sin(bend),
    ]);
  }
  return places;
}

/** Where the thumb has to be to touch the tip of a finger that is bent like this. */
export function touching(index: 0 | 1 | 2 | 3, bones: Bones): InHand {
  const tip = finger(index, bones, 0.3).at(-1) as InHand;
  return [tip[0] - 0.004, tip[1] + 0.004, tip[2] + 0.013];
}

/** The thumb of a hand that nobody described: beside the open hand, over the closed one. */
const resting = (fist: number): InHand => [
  0.092 - 0.026 * fist,
  0.058 - 0.058 * fist,
  0.014 + 0.038 * fist,
];

/** A hand with all its fingers, from the wrist on. */
export function hand(
  camera: Camera,
  wrist: V,
  { along, thumb, palm, fist, fingers = {} }: HandFrame & { fingers?: Fingers },
  skin: Tone,
  least = Number.NEGATIVE_INFINITY,
): Group[] {
  const place = ([far, out, up]: InHand) => go(wrist, [along, far], [thumb, out], [palm, up]);
  const middle = nearness(camera, [wrist, place([0.08, 0, 0])]);
  // Never behind its own forearm by a hair.
  const more = Math.max(0.045, Math.min(0.09, least + 0.003 - middle));
  const inside = dot(palm, camera.to);
  const back: Ball[] = [
    { p: wrist, r: 0.0255, t: 0 },
    { p: place([0.03, 0.013, 0]), r: 0.0215, t: 0.5 },
    { p: place([0.03, -0.012, 0]), r: 0.021, t: 0.5 },
    { p: place([0.05, -0.02, 0]), r: 0.0185, t: 0.7 },
    { p: place([0.08, 0.0245, 0]), r: 0.0145, t: 1 },
    { p: place([0.083, 0.004, 0]), r: 0.015, t: 1 },
    { p: place([0.073, -0.0235, 0]), r: 0.0135, t: 1 },
  ];
  const groups: Group[] = [
    {
      z: middle + more,
      shapes: [
        ...form(camera, back, skin, { base: 0.4, edgeFrom: 0.4 }),
        ...(inside > 0.45 ? creases(camera, place, skin) : []),
      ],
    },
  ];

  for (const index of FINGERS.keys()) {
    const { thick } = FINGERS[index] as (typeof FINGERS)[number];
    const bones = fingers.bend?.[index] ?? closed(fist);
    const places = finger(index, bones, fingers.spread ?? 0.3).map(place);
    const sizes = [thick * 1.1, thick * 1.05, thick, thick * 0.9];
    groups.push(...bonesOf(camera, places, sizes, skin, more + 0.0012, bones));
    const nail = nailOf(camera, places.at(-2) as V, places.at(-1) as V, palm, thick);
    if (nail) groups.push({ z: camera.see(places.at(-1) as V).z + more + 0.006, shapes: [nail] });
  }

  const start = place(FROM);
  const tip = place(fingers.thumb ?? resting(fist));
  const outside = add(add(mul(thumb, 0.8), mul(along, 0.5)), mul(palm, 0.35));
  const places = bow(start, tip, THUMB, outside);
  const thenar: Ball[] = [
    { p: place([0.014, 0.008, 0.004]), r: 0.018, t: 0 },
    { p: start, r: 0.019, t: 0.4 },
    { p: places[1] as V, r: 0.0145, t: 1 },
  ];
  const bones = [0, 30, 30] as const;
  groups.push(
    {
      z: nearness(camera, [start, places[1] as V]) + more + 0.0014,
      shapes: form(camera, thenar, skin, { base: 0.3, edgeFrom: 0.9 }),
    },
    ...bonesOf(camera, places.slice(1), [0.0142, 0.0126, 0.0106], skin, more + 0.0024, bones),
  );
  const last = places.at(-1) as V;
  const side = square(mul(palm, -1), unit(sub(last, places.at(-2) as V)), thumb);
  const nail = nailOf(camera, places.at(-2) as V, last, mul(side, -1), 0.0112);
  if (nail) groups.push({ z: camera.see(last).z + more + 0.008, shapes: [nail] });
  return groups;
}

/** The bones of a finger. Straight ones look like one, bent ones cover each other. */
function bonesOf(
  camera: Camera,
  places: V[],
  sizes: number[],
  skin: Tone,
  more: number,
  bends: readonly number[],
): Group[] {
  if (camera.line > 1.4 && bends.slice(1).every((bend) => bend < 35)) {
    // From far away nobody sees the joints of a straight finger.
    const balls = places.map((p, index) => ({ p, r: sizes[index] as number, t: index ? 1 : 0 }));
    const shapes = form(camera, balls, skin, { base: 0.5, edgeFrom: 0.5 });
    return [{ z: nearness(camera, places) + more, shapes }];
  }
  return places.slice(1).map((end, bone) => {
    const start = places[bone] as V;
    const straight = bone === 0 || (bends[bone] ?? 0) < 35;
    const balls: Ball[] = [
      { p: start, r: sizes[bone] as number, t: 0 },
      { p: add(mul(start, 0.6), mul(end, 0.4)), r: sizes[bone] as number, t: 0.4 },
      { p: end, r: sizes[bone + 1] as number, t: 1 },
    ];
    return {
      z: nearness(camera, [start, end]) + more + bone * 0.0007,
      shapes: form(camera, balls, skin, straight ? { base: 0.3, edgeFrom: 0.9 } : {}),
    };
  });
}

/** Three bones in a soft bow between two places. */
function bow(from: V, to: V, bones: number[], outside: V): V[] {
  const chord = Math.min(length(sub(to, from)), bones.reduce((a, b) => a + b, 0) * 0.998);
  const ahead = unit(sub(to, from));
  const aside = square(outside, ahead, [0, 1, 0]);
  const walk = (turn: number) => {
    const spots: [number, number][] = [[0, 0]];
    for (const [index, bone] of bones.entries()) {
      const [x, y] = spots[index] as [number, number];
      spots.push([x + bone * cos(turn * index), y - bone * sin(turn * index)]);
    }
    return spots;
  };
  let [low, high] = [0, 100];
  for (let step = 0; step < 18; step++) {
    const turn = (low + high) / 2;
    const [x, y] = walk(turn).at(-1) as [number, number];
    if (Math.hypot(x, y) > chord) low = turn;
    else high = turn;
  }
  const spots = walk(low);
  const [x, y] = spots.at(-1) as [number, number];
  const far = Math.hypot(x, y) || 1;
  const [c, s] = [x / far, -y / far];
  return spots.map(([a, b]) => go(from, [ahead, a * c - b * s], [aside, a * s + b * c]));
}

/** The lines in the palm show which side of the hand it is. */
function creases(camera: Camera, place: (at: InHand) => V, skin: Tone): Shape[] {
  const lines: InHand[][] = [
    [
      [0.062, 0.034, 0.012],
      [0.056, 0.014, 0.014],
      [0.04, 0.001, 0.014],
      [0.018, -0.002, 0.012],
    ],
    [
      [0.052, -0.034, 0.012],
      [0.058, -0.012, 0.014],
      [0.07, 0.008, 0.014],
      [0.074, 0.02, 0.012],
    ],
  ];
  return lines.map((line) => ({
    d: curve(line.map((at) => camera.see(place(at)))),
    line: skin.edge,
    width: camera.line * 0.8,
    opacity: 0.4,
  }));
}

/** A nail, when the back of the finger can be seen from close by. */
function nailOf(camera: Camera, from: V, tip: V, palm: V, thick: number): Shape | null {
  const way = unit(sub(tip, from));
  const top = square(mul(palm, -1), way, palm);
  if (camera.line > 1.4 || dot(top, camera.to) < 0.35) return null;
  const at = go(tip, [top, thick * 0.75], [way, thick * 0.1]);
  const ends = [go(at, [way, -thick * 0.35]), go(at, [way, thick * 0.35])];
  return {
    d: band(ends.map((end) => camera.disc(end, thick * 0.42))),
    fill: '#f6d3bd',
    opacity: 0.9,
  };
}
