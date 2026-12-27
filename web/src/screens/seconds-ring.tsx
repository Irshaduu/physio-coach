import type { ReactNode } from 'react';

type SecondsRingProps = {
  /** The number that is counted now; 0 shows none. */
  second: number;
  /** All of them: the ring has one piece for each. */
  of: number;
  /** What happens, inside the ring. */
  children: ReactNode;
  /** A photo fills the whole circle. A drawing leaves room for the number. */
  full?: boolean;
};

const R = 45.6;
const OPEN = 74; // degrees at the bottom, where the number stands
const MOST = 60; // pieces; more could not be told apart

/**
 * The heart of the app: the coach inside a ring with one piece for each second, and the number in
 * its opening. Its colour is that of the text around it, and shows from across the room what to do.
 */
export function SecondsRing({ second, of, children, full }: SecondsRingProps) {
  const pieces = Math.max(1, Math.min(MOST, of));
  const lit = of ? Math.round((second / of) * pieces) : 0;
  const step = (360 - OPEN) / pieces;
  const gap = Math.min(pieces > 30 ? 1.1 : 3.4, step * 0.4);
  const from = 90 + OPEN / 2;
  return (
    <div className="relative [container-type:inline-size]">
      <div className="stage absolute inset-[7.2%] overflow-hidden rounded-full">
        <div className={`absolute inset-x-0 ${full ? 'inset-y-0' : 'top-[4%] h-[75%]'}`}>
          {children}
        </div>
      </div>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="relative block w-full">
        <g fill="none" strokeWidth="3.6" strokeLinecap={pieces > 30 ? 'butt' : 'round'}>
          {Array.from({ length: pieces }, (_, index) => {
            const start = from + index * step + gap;
            return (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never change places
                key={index}
                d={arc(start, start + step - 2 * gap)}
                className={index < lit ? 'stroke-current' : 'stroke-track'}
              />
            );
          })}
        </g>
      </svg>
      {second > 0 && (
        <p
          className={`absolute bottom-[-2.5%] left-1/2 w-max -translate-x-1/2 leading-[0.86] font-bold tracking-tighter text-ink tabular-nums ${second > 99 ? 'text-[max(96px,25cqw)]' : 'text-[max(96px,30cqw)]'}`}
        >
          {second}
        </p>
      )}
    </div>
  );
}

function arc(start: number, end: number): string {
  const spot = (angle: number) => {
    const way = (angle * Math.PI) / 180;
    return `${(50 + R * Math.cos(way)).toFixed(2)} ${(50 + R * Math.sin(way)).toFixed(2)}`;
  };
  return `M${spot(start)}A${R} ${R} 0 ${end - start > 180 ? 1 : 0} 1 ${spot(Math.max(end, start + 0.4))}`;
}
