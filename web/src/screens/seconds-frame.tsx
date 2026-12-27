import type { ReactNode } from 'react';

type SecondsFrameProps = {
  /** The second that is counted now; 0 lights nothing. */
  second: number;
  /** All of them: the frame has one piece for each. */
  of: number;
  /** What happens, on the stage. */
  children: ReactNode;
  className?: string;
};

const MOST = 60; // pieces; more could not be told apart

/**
 * The heart of the app: the coach on a wide stage, and around it one piece of light for each second.
 * Its colour is that of the text around it, and shows from across the room what to do. Nothing ever
 * lies on the coach: the number stands beside the words below.
 */
export function SecondsFrame({ second, of, children, className = '' }: SecondsFrameProps) {
  const pieces = Math.max(1, Math.min(MOST, of));
  const lit = of ? Math.round((second / of) * pieces) : 0;
  const gap = Math.min(0.4, pieces * 0.014); // about as wide between ten pieces as between twenty
  const line = {
    width: '100%',
    height: '100%',
    rx: 22,
    pathLength: pieces, // so one piece is 1 long, however large the stage is
    strokeDashoffset: -gap / 2,
  };
  return (
    <div
      className={`stage relative w-full overflow-hidden rounded-stage [container-type:size] ${className}`}
    >
      {/* Placed, not only as high as the stage: WebKit forgets that a limit made the stage lower. */}
      <div className="absolute inset-0">{children}</div>
      <svg aria-hidden="true" className="seconds" strokeLinecap={pieces > 36 ? 'butt' : 'round'}>
        <rect {...line} className="stroke-track" strokeDasharray={`${1 - gap} ${gap}`} />
        {lit > 0 && (
          <rect {...line} className="stroke-current" strokeDasharray={first(lit, pieces, gap)} />
        )}
      </svg>
    </div>
  );
}

/** Dashes for the first pieces only: what is left of the way around belongs to the last gap. */
function first(lit: number, pieces: number, gap: number): string {
  return Array.from(
    { length: lit },
    (_, index) => `${1 - gap} ${index + 1 < lit ? gap : gap + pieces - lit}`,
  ).join(' ');
}
