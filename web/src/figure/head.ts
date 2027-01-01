import type { Group, Shape } from './body.ts';
import { form, nearness } from './body.ts';
import type { Camera } from './camera.ts';
import { along, band, curve } from './hull.ts';
import { FACE, type Look } from './look.ts';
import { add, cos, cross, dot, type Frame, go, mul, sin, unit, type V } from './math.ts';
import type { Skeleton } from './skeleton.ts';

const SKULL = 0.112;
const HAIR = 0.122;

/** The neck, the face and the hair. */
export function headOf({ at, frames }: Skeleton, camera: Camera, look: Look): Group {
  const { head, top } = frames;
  const middle = at.head;
  const skull = go(middle, [head.u, 0.014], [head.f, -0.006]);
  const jaw = go(middle, [head.u, -0.052], [head.f, 0.022]);
  const neck = form(
    camera,
    [
      { p: go(at.neck, [top.u, -0.012]), r: 0.052 },
      { p: go(middle, [head.u, -0.07], [head.f, -0.018]), r: 0.05 },
    ],
    look.skin,
  );
  const nose = form(
    camera,
    [
      { p: go(middle, [head.f, 0.111], [head.u, -0.018]), r: 0.0155 },
      { p: go(middle, [head.f, 0.101], [head.u, 0.012]), r: 0.009 },
    ],
    look.skin,
    { line: 0 },
  );
  // From the front only its shadow is seen.
  const under = [-0.0125, -0.005, 0.005, 0.0125].map((side) =>
    camera.see(
      go(
        middle,
        [head.f, 0.124],
        [head.l, side],
        [head.u, -0.029 - 60 * (0.0125 ** 2 - side ** 2)],
      ),
    ),
  );
  const fromFront: Shape[] = [
    { d: curve(under), line: look.skin.edge, width: camera.line * 0.85, opacity: 0.75 },
  ];
  const face = form(
    camera,
    [
      { p: skull, r: SKULL },
      { p: jaw, r: 0.074 },
    ],
    look.skin,
  );
  const ears = ([1, -1] as const).map((side) => ({
    near: dot(head.l, camera.to) * side > 0,
    shapes: form(
      camera,
      [{ p: go(middle, [head.l, side * 0.111], [head.u, -0.014], [head.f, -0.008]), r: 0.023 }],
      look.skin,
    ),
  }));
  const knot = look.knot
    ? form(camera, [{ p: go(skull, [head.u, 0.142], [head.f, -0.056]), r: 0.05 }], look.hair)
    : [];
  const inFront = dot(head.f, camera.to) > -0.1;
  const hair = cap(camera, skull, head, look);
  const seen = facePaint(camera, middle, head);
  return {
    z: nearness(camera, [at.neck, middle]) + 0.01,
    shapes: [
      ...neck,
      ...ears.filter((ear) => !ear.near).flatMap((ear) => ear.shapes),
      ...(inFront ? knot : []),
      ...(dot(head.f, camera.to) > 0 ? [] : nose),
      ...face,
      ...(dot(head.f, camera.to) > 0.6 ? fromFront : dot(head.f, camera.to) > 0 ? nose : []),
      ...seen,
      ...hair,
      ...(inFront ? [] : knot),
      ...ears.filter((ear) => ear.near).flatMap((ear) => ear.shapes),
    ],
  };
}

/** The hair is a ball that is cut off by a plane: high at the forehead, low at the neck. */
function cap(camera: Camera, skull: V, { l, u, f }: Frame, look: Look): Shape[] {
  const axis = unit(add(mul(u, 0.84), mul(f, -0.54)));
  const cut = 0.1;
  const wide = Math.sqrt(1 - cut * cut);
  const other = cross(axis, l);
  const line = Array.from({ length: 72 }, (_, index) => {
    const angle = index * 5;
    const way = add(mul(axis, cut), mul(add(mul(l, cos(angle)), mul(other, sin(angle))), wide));
    return { way, z: dot(way, camera.to) };
  });
  const middle = camera.see(skull);
  const size = camera.disc(skull, HAIR).r;
  const flat = (way: V) => {
    const { x, y } = camera.see(go(skull, [way, HAIR]));
    return { x, y };
  };
  // The part of the rim that is covered with hair.
  const see = camera.see(axis);
  const origin = camera.see([0, 0, 0]);
  const [ax, ay] = [(see.x - origin.x) / 200, (see.y - origin.y) / 200];
  const tilt = Math.hypot(ax, ay);
  const towards = Math.atan2(ay, ax);
  const reach = tilt > cut ? Math.acos(cut / tilt) : 0;
  if (!reach) {
    return dot(axis, camera.to) > 0
      ? paint(
          camera,
          along(
            line.map(({ way }) => flat(way)),
            true,
          ),
          skull,
          look,
        )
      : [];
  }
  const rim = Array.from({ length: 25 }, (_, index) => {
    const angle = towards - reach + (2 * reach * index) / 24;
    return { x: middle.x + size * Math.cos(angle), y: middle.y + size * Math.sin(angle) };
  });
  // The visible half of the hairline, from the end of the rim back to its start.
  const start = line.findIndex(({ z }, index) => z >= 0 && (line.at(index - 1)?.z ?? 0) < 0);
  const front: { x: number; y: number }[] = [];
  for (let step = 0; step < line.length; step++) {
    const point = line[(start + step) % line.length];
    if (!point || point.z < 0) break;
    front.push(flat(point.way));
  }
  const end = rim.at(-1) as { x: number; y: number };
  const gap = (p: { x: number; y: number } | undefined) =>
    p ? Math.hypot(p.x - end.x, p.y - end.y) : 0;
  if (gap(front[0]) > gap(front.at(-1))) front.reverse();
  return paint(camera, along([...rim, ...front], true), skull, look);
}

function paint(camera: Camera, d: string, skull: V, look: Look): Shape[] {
  const { x, y, r } = camera.disc(skull, HAIR);
  const shine = band([
    { x: x - r * 0.42, y: y - r * 0.58, r: r * 0.1 },
    { x: x - r * 0.12, y: y - r * 0.72, r: r * 0.09 },
  ]);
  return [
    { d, line: look.hair.edge, width: camera.line, opacity: 0.5 },
    { d, fill: look.hair.shade },
    { d: shine, fill: look.hair.light, opacity: 0.9 },
  ];
}

/** Eyes, brows, a smile and warm cheeks, as far as they can be seen. */
function facePaint(camera: Camera, middle: V, { l, u, f }: Frame): Shape[] {
  const on = (side: number, high: number, far = 0.111) =>
    go(
      middle,
      [f, far * cos(side) * cos(high)],
      [l, far * sin(side) * cos(high)],
      [u, far * sin(high)],
    );
  const visible = (side: number, high: number, least = 0.18) =>
    dot(
      add(add(mul(f, cos(side) * cos(high)), mul(l, sin(side) * cos(high))), mul(u, sin(high))),
      camera.to,
    ) > least;
  const line = (points: V[], width: number): Shape => ({
    d: curve(points.map(camera.see)),
    line: FACE.line,
    width,
  });
  const shapes: Shape[] = [];
  for (const side of [23, -23]) {
    const out = Math.sign(side);
    if (visible(side * 1.6, -20, 0.5)) {
      const cheek = band([camera.disc(on(side * 1.6, -22, 0.106), 0.019)]);
      shapes.push({ d: cheek, fill: FACE.cheek, opacity: 0.32 });
    }
    if (!visible(side, 2)) continue;
    const eye = [camera.disc(on(side, 5), 0.0115), camera.disc(on(side, -1), 0.0115)];
    shapes.push({ d: band(eye), fill: FACE.line });
    shapes.push(
      line([on(side - out * 8, 22), on(side + out * 2, 25), on(side + out * 12, 20)], 2.4),
    );
  }
  // The mouth is on the chin's own roundness.
  const chin = go(middle, [u, -0.05], [f, 0.024]);
  const lips = (side: number) =>
    go(chin, [f, 0.073 * cos(side)], [l, 0.073 * sin(side)], [u, -0.004 - 0.009 * cos(side * 4)]);
  const smile = [-21, -14, -7, 0, 7, 14, 21].filter((side) => visible(side, -8, 0.12));
  if (smile.length > 3) shapes.push({ ...line(smile.map(lips), 2.3), line: FACE.lips });
  return shapes;
}
