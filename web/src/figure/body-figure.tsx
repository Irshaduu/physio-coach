import { useEffect, useRef } from 'react';
import { keepSharp } from './keep-sharp';
import { paint } from './paint';
import { picture, type Scene } from './scene';
import { BODY, SPOTS } from './scenes/parts';

const BODY_SCENE: Scene = {
  poses: [BODY],
  view: { down: 3 },
  frame: { at: [0, 0.85], wide: 2.4 },
};

const BEHIND = ['upper-back', 'lower-back'];
const TO_TURN = 650;

/** Where each part is in the picture. Balance has no place of its own. */
const placesOf = () =>
  Object.entries(SPOTS)
    .filter(([part]) => part !== 'balance')
    .flatMap(([part, feel]) =>
      picture({ ...BODY_SCENE, feel }, 0).shapes.flatMap(({ disc }) =>
        disc ? [{ part, x: disc.x, y: disc.y }] : [],
      ),
    );

/** The part that lies nearest to this place on the element. See `paint`: it is as large as it fits. */
function partAt(element: Element, clientX: number, clientY: number): string {
  const { left, top, width, height } = element.getBoundingClientRect();
  const [x, y, wide, high] = picture(BODY_SCENE, 0).box;
  const scale = Math.min(width / wide, height / high);
  const across = x + wide / 2 + (clientX - left - width / 2) / scale;
  const down = y + high / 2 + (clientY - top - height / 2) / scale;
  const far = (place: { x: number; y: number }) => Math.hypot(place.x - across, place.y - down);
  return placesOf().reduce((one, other) => (far(other) < far(one) ? other : one)).part;
}

type BodyFigureProps = {
  part: string | null;
  /** Somebody taps the coach where it hurts. For the keyboard there are the names beside it. */
  onPoint: (part: string) => void;
  className?: string;
};

/** The coach from the front; for the back it turns around. The chosen part glows. */
export function BodyFigure({ part, onPoint, className = '' }: BodyFigureProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const turned = useRef(0);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const from = turned.current;
    const to = part && BEHIND.includes(part) ? 180 : 0;
    const feel = part ? SPOTS[part] : undefined;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let begun: number | null = null;
    const draw = () => {
      const size = [element.width, element.height] as const;
      paint(context, picture({ ...BODY_SCENE, feel }, 0, turned.current), size);
    };
    const step = (now: number) => {
      begun ??= now;
      const part = calm ? 1 : Math.min(1, (now - begun) / TO_TURN);
      turned.current = from + (to - from) * (1 - (1 - part) ** 3);
      draw();
      if (part < 1) frame = requestAnimationFrame(step);
    };
    const letGo = keepSharp(element, draw);
    if (from !== to) frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      letGo();
    };
  }, [part]);
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={({ currentTarget, clientX, clientY }) =>
        onPoint(partAt(currentTarget, clientX, clientY))
      }
      className={className}
    >
      <canvas ref={canvas} className="block size-full" />
    </button>
  );
}
