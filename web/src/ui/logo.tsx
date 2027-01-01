import { APP } from '../text/names';

/** A ring that counts, and somebody who stretches: the ring is the body, the ball is the head. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="4 4 54 54" className="flex-none" aria-hidden="true">
      <path
        d="M50.79 27.16A20 20 0 1 1 20.53 17.62"
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        className="stroke-go"
      />
      <circle cx="43.5" cy="14.5" r="6.8" fill="#ff9c84" />
    </svg>
  );
}

/** The name of the app beside its sign. `word`: where there is no room for the name. */
export function Brand({ word }: { word: string }) {
  return (
    <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <Logo />
      <span lang="en" className={word}>
        {APP}
      </span>
    </p>
  );
}
