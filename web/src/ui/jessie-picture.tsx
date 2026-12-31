import { useState } from 'react';
import { staticAddress } from '../db';

/** Where the parts that move lie on her picture. They were made together. */
const ARM = { left: 0, top: '46.1%', width: '27.6%', transformOrigin: '82.9% 90.1%' };
const SHUT = { left: '22.4%', top: '27.5%', width: '44%' };
const file = (name: string) => staticAddress(`/jessie/${name}.webp`) ?? '';

/** Her face in a ring, as small as an icon. */
export function JessieFace() {
  return (
    // In the bar of a phone it is higher than the bar, and takes no tap there.
    <span className="stage pointer-events-none block size-(--face) flex-none overflow-hidden rounded-full border-2 border-go">
      <img src={file('button')} alt="" draggable={false} className="size-full" />
    </span>
  );
}

/**
 * Jessie herself, from the waist up: she comes up from below, waves and blinks, and then she is still. She
 * has a look of her own, the coach who shows the exercises is somebody else. Only parts of a picture are
 * turned and shown, so that costs nothing.
 */
export function Jessie({ className }: { className: string }) {
  const [came, setCame] = useState(0);
  const onLoad = () => setCame((before) => before + 1);
  const isThere = came === 2; // on a slow line she comes a little later, but never without her arm
  const moves = (how: string) => `absolute ${isThere ? how : ''}`;
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none block aspect-square ${isThere ? 'animate-rise' : 'invisible'} ${className}`}
    >
      <img src={file('body')} alt="" onLoad={onLoad} className="size-full" />
      <img
        src={file('shut')}
        alt=""
        className={`opacity-0 ${moves('animate-blink')}`}
        style={SHUT}
      />
      <img src={file('arm')} alt="" onLoad={onLoad} className={moves('animate-wave')} style={ARM} />
    </span>
  );
}
