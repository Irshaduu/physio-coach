import type { Disc } from './hull.ts';
import { cos, cross, dot, sin, type V } from './math.ts';

/** From where the figure is seen. */
export type View = {
  /** Around the figure: 0 from the front of the scene, 90 from its right side. */
  turn?: number;
  /** Looks down on it by so many degrees. */
  down?: number;
};

/** One metre in the units of the picture. */
export const METRE = 200;

export type Camera = {
  /** From the scene to the viewer. */
  to: V;
  /** A place of the scene in the picture. `z`: how near it is, in metres. */
  see(place: V): { x: number; y: number; z: number };
  disc(place: V, radius: number): Disc;
  /** How thick the line around a form is. */
  line: number;
};

/** `wide`: how much of the scene is in the picture, in metres. From close by, lines get finer. */
export function camera({ turn = 0, down = 8 }: View, wide = 2): Camera {
  const to: V = [sin(turn) * cos(down), sin(down), cos(turn) * cos(down)];
  const right: V = [cos(turn), 0, -sin(turn)];
  const up = cross(to, right);
  const see = (place: V) => ({
    x: dot(place, right) * METRE,
    y: -dot(place, up) * METRE,
    z: dot(place, to),
  });
  return {
    to,
    see,
    line: 0.35 + 1.05 * Math.min(2, wide),
    disc(place, radius) {
      const { x, y } = see(place);
      return { x, y, r: radius * METRE };
    },
  };
}
