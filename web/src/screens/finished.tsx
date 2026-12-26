import { useLocation } from 'react-router';
import { useMe, useSessions } from '../db';
import { Living } from '../figure/living';
import { CHEER } from '../figure/scenes/cheer';
import { days, sessionScore, streak } from '../progress';
import { useText } from '../text';
import { today } from '../text/dates';
import { ButtonLink } from '../ui/button';
import { HomeScreenOffer } from '../ui/home-screen';
import { Icon } from '../ui/icon';
import { Ring } from '../ui/ring';
import { Title } from '../ui/screen';
import { PhaseLight } from './phase-light';

/** What the session screen hands over. */
export type Finish = { done: number; target: number };

export function FinishedScreen() {
  const text = useText();
  const me = useMe();
  const finish = useLocation().state as Finish | null;
  // One of 200 is not nothing.
  const percent = finish && Math.max(finish.done ? 1 : 0, sessionScore(finish));

  const nothing = finish?.done === 0;
  let title = text.finished_some;
  if (nothing) title = text.finished_none;
  else if (percent === 100) title = text.finished_all;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
      <PhaseLight light={nothing ? null : 'green'} />
      <div className="flex flex-1 animate-in flex-col items-center justify-center gap-5 py-8">
        {!nothing && (
          <Ring
            part={(percent ?? 100) / 100}
            thick={5}
            className="w-[min(17rem,38dvh)] aspect-square"
          >
            <span className="stage size-[84%] overflow-hidden rounded-full">
              <Living
                scene={CHEER}
                act="show"
                className="mx-auto h-full w-[133%] -translate-x-[12.4%]"
              />
            </span>
          </Ring>
        )}
        <div className="grid gap-2">
          <Title className="text-3xl">{title}</Title>
          {percent !== null && (
            <p className="text-lg text-soft">
              {nothing ? text.finished_nothing : text.finished_part(percent)}
            </p>
          )}
        </div>
        {finish && !nothing && <Facts done={finish.done} />}
      </div>
      <div className="grid grid-cols-1 gap-2.5">
        <ButtonLink to="/progress" replace>
          {text.done}
        </ButtonLink>
        {me?.is_guest && !nothing && (
          <ButtonLink look="second" to="/save">
            {text.title_save}
          </ButtonLink>
        )}
        <HomeScreenOffer />
      </div>
    </main>
  );
}

function Facts({ done }: { done: number }) {
  const text = useText();
  const sessions = useSessions();
  if (!sessions) return null;
  const inARow = streak(
    days(sessions).map(({ date }) => date),
    today(),
  );
  return (
    <dl className="flex flex-wrap justify-center gap-3">
      <div className="surface flex min-w-32 flex-col-reverse px-5 py-3.5">
        <dt className="text-sm text-soft">{text.finished_times(done)}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{done}</dd>
      </div>
      {inARow > 0 && (
        <div className="surface flex min-w-32 flex-col-reverse px-5 py-3.5">
          <dt className="text-sm text-soft">{text.days_in_a_row(inARow)}</dt>
          <dd className="flex items-center justify-center gap-1.5 text-2xl font-semibold text-amber tabular-nums">
            <Icon name="flame" size={24} />
            {inARow}
          </dd>
        </div>
      )}
    </dl>
  );
}
