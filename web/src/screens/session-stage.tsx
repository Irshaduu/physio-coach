import type { RunView } from '../coach';
import { useWorkout } from '../db';
import type { Cue, Phase } from '../engine';
import { type Act, Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { scenes as PARTS } from '../figure/scenes/parts';
import { exerciseOf } from '../library';
import { firstLetter } from '../ui/first-letter';
import { SecondsFrame } from './seconds-frame';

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

/** These count down, so the frame is full already while the coach still says the word. */
const DOWN: Phase[] = ['relax', 'switch', 'break'];
const litOf = ({ phase, second, of, wait }: Cue) =>
  DOWN.includes(phase) && wait === 'voice' ? of : second;

type SessionStageProps = {
  item: RunView['items'][number];
  cue: RunView['cue'];
  paused: boolean;
  className?: string;
};

export function SessionStage({ item, cue, paused, className }: SessionStageProps) {
  const photo = useWorkout(item.workout_id)?.photo;
  const exercise = exerciseOf(item.workout_id);
  // Somebody's own exercise: their photo, or its part of the body.
  const scene = exercise ? SCENES[exercise.slug] : !photo && PARTS[item.body_part ?? ''];
  return (
    <SecondsFrame second={litOf(cue)} of={cue.of || item.hold_seconds} className={className}>
      {scene ? (
        // The other side is the same picture in a mirror.
        <div className={`size-full p-1.5 ${cue.side === 2 ? '-scale-x-100' : ''}`}>
          <Living
            scene={scene}
            act={paused ? 'rest' : ACTS[cue.phase]}
            seconds={item.hold_seconds}
            fills
            className="size-full"
          />
        </div>
      ) : photo ? (
        // All of it, and inside the light.
        <img src={photo} alt="" className="size-full object-contain p-2.5 desk:p-3.5" />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-full place-items-center text-[min(56cqh,30cqw)] leading-none font-semibold text-green"
        >
          {firstLetter(item.name)}
        </span>
      )}
    </SecondsFrame>
  );
}
