import type { RunView } from '../coach';
import { useWorkout } from '../db';
import { firstLetter } from '../ui/photo-tile';

const RADIUS = 126;
const ROUND = 2 * Math.PI * RADIUS;

/** The photo in a ring that shows the seconds, with the number over it: at least 96 px. */
export function CountRing({ item, cue }: { item: RunView['items'][number]; cue: RunView['cue'] }) {
  const photo = useWorkout(item.workout_id)?.photo;
  const part = cue.of ? cue.second / cue.of : 0;
  return (
    <div className="grid max-h-[100cqw] min-h-44 w-full flex-1 basis-44 not-roomy:min-h-32 not-roomy:basis-32 place-items-center [container-type:size] not-roomy:order-first sideways:w-67 sideways:max-h-none sideways:row-span-2 sideways:row-start-1 sideways:h-full">
      <div className="relative size-[min(100cqw,100cqh)]">
        <div className="absolute inset-[6.5%] grid place-items-center overflow-hidden rounded-full bg-deep-green text-[32cqmin] leading-none font-extrabold text-green">
          {photo ? (
            <img src={photo} alt="" className="size-full object-cover" />
          ) : (
            !cue.second && <span aria-hidden="true">{firstLetter(item.name)}</span>
          )}
          {cue.second > 0 && <div className="absolute inset-0 bg-ground/75" />}
        </div>
        <svg viewBox="0 0 268 268" aria-hidden="true" className="absolute inset-0 -rotate-90">
          <g fill="none" strokeWidth="11">
            <circle cx="134" cy="134" r={RADIUS} className="stroke-track" />
            {part > 0 && (
              <circle
                cx="134"
                cy="134"
                r={RADIUS}
                stroke="currentColor"
                strokeLinecap="round"
                strokeDasharray={`${ROUND * part} ${ROUND}`}
              />
            )}
          </g>
        </svg>
        {cue.second > 0 && (
          <p
            className={`absolute inset-0 grid place-items-center leading-none font-extrabold tracking-tighter text-ink tabular-nums ${cue.second > 99 ? 'text-count-long' : 'text-count'}`}
          >
            {cue.second}
          </p>
        )}
      </div>
    </div>
  );
}
