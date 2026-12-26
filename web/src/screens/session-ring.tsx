import type { RunView } from '../coach';
import { useWorkout } from '../db';
import type { Phase } from '../engine';
import { type Act, Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { scenes as PARTS } from '../figure/scenes/parts';
import { exerciseOf } from '../library';
import { firstLetter } from '../ui/first-letter';
import { SecondsRing } from './seconds-ring';

/** The coach moves with the voice: into the position at Hold, and back at Relax. */
const ACTS: Record<Phase, Act> = {
  intro: 'show',
  ready: 'rest',
  hold: 'hold',
  relax: 'rest',
  switch: 'rest',
  break: 'show',
  done: 'rest',
};

type SessionRingProps = {
  item: RunView['items'][number];
  cue: RunView['cue'];
  paused: boolean;
};

export function SessionRing({ item, cue, paused }: SessionRingProps) {
  const photo = useWorkout(item.workout_id)?.photo;
  const exercise = exerciseOf(item.workout_id);
  // Somebody's own exercise: their photo, or its part of the body.
  const scene = exercise ? SCENES[exercise.slug] : !photo && PARTS[item.body_part ?? ''];
  return (
    <SecondsRing second={cue.second} of={cue.of || item.hold_seconds} full={!scene}>
      {scene ? (
        // The other side is the same picture in a mirror.
        <div className={`size-full ${cue.side === 2 ? '-scale-x-100' : ''}`}>
          <Living
            scene={scene}
            act={paused ? 'rest' : ACTS[cue.phase]}
            seconds={item.hold_seconds}
            className="size-full"
          />
        </div>
      ) : photo ? (
        <>
          <img src={photo} alt="" className="size-full object-cover" />
          {cue.second > 0 && (
            <div className="absolute inset-0 bg-linear-to-t from-ground/95 from-12% to-transparent to-55%" />
          )}
        </>
      ) : (
        <span
          aria-hidden="true"
          className="grid size-full place-items-center pb-[14%] text-[30cqw] leading-none font-semibold text-green"
        >
          {firstLetter(item.name)}
        </span>
      )}
    </SecondsRing>
  );
}
