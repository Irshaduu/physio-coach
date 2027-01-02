import { useList } from '../db';
import type { Item } from '../engine';
import { type Act, Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { CHEER } from '../figure/scenes/cheer';
import { scenes as PARTS } from '../figure/scenes/parts';
import { exerciseOf } from '../library';
import { firstLetter } from '../ui/first-letter';
import { SecondsFrame } from './seconds-frame';

type ExerciseStageProps = {
  item: Item;
  /** What the coach does. */
  act: Act;
  /** So many of the seconds around the stage are lit, and so many there are. */
  second?: number;
  of?: number;
  /** For the second side: the same picture in a mirror. */
  mirrored?: boolean;
  className?: string;
};

const PLACE = 'aspect-4/5 max-h-full self-center [grid-area:stage]';

/** The coach is glad: there is no exercise any more. */
export function GladStage() {
  return (
    <SecondsFrame second={0} of={1} className={PLACE}>
      <Living scene={CHEER} act="show" fills className="size-full p-1.5" />
    </SecondsFrame>
  );
}

/** The coach with one exercise, on Home and in a session. */
export function ExerciseStage(props: ExerciseStageProps) {
  const { item, act, second = 0, of = item.hold_seconds, mirrored, className } = props;
  const photo = useList()?.find(({ workout }) => workout.id === item.workout_id)?.photo;
  const exercise = exerciseOf(item.workout_id);
  // Somebody's own exercise: their photo, or its part of the body.
  const scene = exercise ? SCENES[exercise.slug] : !photo && PARTS[item.body_part ?? ''];
  return (
    <SecondsFrame second={second} of={of} className={`${PLACE} ${className ?? ''}`}>
      {scene ? (
        <div className={`size-full p-1.5 ${mirrored ? '-scale-x-100' : ''}`}>
          <Living scene={scene} act={act} seconds={item.hold_seconds} fills className="size-full" />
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
