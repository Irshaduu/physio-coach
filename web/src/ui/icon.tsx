/** Lines of 24 by 24. Those in SOLID are filled. */
const PATHS = {
  home: 'M4 11.500 12 4.500l8 7M6.500 9.800V19.500h11V9.800M10 19.500v-5h4v5',
  exercises:
    'M12 6.400a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4 6.500c2 3.3 4.8 4.3 8 4.300s6-1 8-4.300M12 10.800v4.400M12 15.2 8 21.500M12 15.200l4 6.3',
  progress: 'M5 20.500v-6M12 20.500v-17M19 20.500v-10.5',
  me: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.500c.8-4.3 4-6 7.5-6s6.7 1.7 7.5 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  next: 'm9.5 5.5 6.5 6.5-6.5 6.5',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  up: 'm5.5 15 6.5-6.5 6.5 6.5',
  down: 'm5.5 9 6.5 6.500L18.5 9',
  done: 'm5 12.5 4.5 4.500L19 7.5',
  search: 'M10.8 17.600a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.600ZM15.8 15.800l4.7 4.7',
  camera:
    'M4 8h3l1.8-3h6.400L17 8h3v11.500H4zM12 16.800a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.600Z',
  picture: 'M4 5h16v14H4zM4 16.500l5-5 4 4 2.5-2.5 4.5 4.500M15.5 9h.01',
  repeat:
    'M4 11V9.500A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.500a3.5 3.5 0 0 1-3.5 3.500H5M8 21l-3-3 3-3',
  hold: 'M7 3.500h10M7 20.500h10M8 3.500c0 5 8 6 8 8.500s-8 3.5-8 8.500M16 3.500c0 5-8 6-8 8.500s8 3.5 8 8.5',
  rest: 'M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z',
  care: 'M12 4 3 19.500h18zM12 10v4.500M12 17.200h.01',
  need: 'M5 9.500h14v10H5zM8.5 9.500V7a3.5 3.5 0 0 1 7 0v2.5',
  flame:
    'M12 21c-3.9 0-6.5-2.6-6.5-6 0-4.5 4-6 4.5-11 3 1.5 4.5 4 4.5 6.5 1-.5 1.5-1.3 1.8-2.3 1.5 1.8 2.2 4 2.2 6.3 0 3.9-2.6 6.5-6.5 6.500Z',
  phone: 'M7 2.800h10v18.400H7zM10.5 18.200h3',
  safe: 'M12 3 5 5.500V11c0 4.5 3 8 7 10 4-2 7-5.5 7-10V5.500zM9 11.800l2.2 2.2 4-4.2',
  edit: 'm14.5 6 3.5 3.500L8.5 19H5v-3.500zM12.5 8l3.5 3.5',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.3 10.500v5.500M13.7 10.500v5.5',
  turn: 'M20 12c0 2.2-3.6 4-8 4s-8-1.8-8-4 3.6-4 8-4c2.5 0 4.7.6 6.2 1.500M18.5 6v3.700h-3.7',
  language:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 9h17M3.5 15h17M12 3c-2.6 2.7-3.8 5.7-3.8 9s1.2 6.3 3.8 9c2.6-2.7 3.8-5.7 3.8-9S14.6 5.7 12 3Z',
  sound:
    'M4 9.500h3.500l5-4v13l-5-4H4zM16 9a4.5 4.5 0 0 1 0 6M18.700 6.300a8.200 8.200 0 0 1 0 11.400',
  shut: 'm6 6 12 12M18 6 6 18',
  send: 'M5 12h13.500M12.5 6l6 6-6 6',
  leave: 'M14 4.500H6v15h8M10.5 12H20M17 8.500l3.5 3.5-3.5 3.5',
} as const;

const SOLID = {
  play: 'M7 4.300v15.400c0 .9 1 1.5 1.8 1L21 13c.8-.5.8-1.5 0-2L8.8 3.300c-.8-.5-1.8.1-1.8 1Z',
  pause:
    'M8 4.500h1.500a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1ZM14.5 4.500H16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-1.500a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z',
  stop: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
  skip: 'M5 5.300v13.400c0 .9 1 1.4 1.7.9l9.3-6.700v5.600a1.2 1.2 0 0 0 2.4 0v-13a1.2 1.2 0 0 0-2.4 0v5.600L6.7 4.400C6 3.9 5 4.4 5 5.300Z',
} as const;

export type IconName = keyof typeof PATHS | keyof typeof SOLID;

/** Always next to words, or in a button with a name, so it stays silent for screen readers. */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const solid = name in SOLID;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="flex-none"
      fill={solid ? 'currentColor' : 'none'}
      stroke={solid ? 'none' : 'currentColor'}
      strokeWidth={size > 30 ? 1.7 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={{ ...PATHS, ...SOLID }[name]} />
    </svg>
  );
}
