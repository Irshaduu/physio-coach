const PATHS = {
  list: 'M4 6h16M4 12h16M4 18h10',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c1-5 15-5 16 0',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  next: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  up: 'm5 15 7-7 7 7',
  down: 'm5 9 7 7 7-7',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  done: 'm5 12.5 4.5 4.5L19 7',
};

/** Always next to words, so it stays silent for screen readers. */
export function Icon({ name, size = 22 }: { name: keyof typeof PATHS | 'play'; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="flex-none"
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke={name === 'play' ? 'none' : 'currentColor'}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={name === 'play' ? 'M6 3.5v17l14-8.5z' : PATHS[name]} />
    </svg>
  );
}
