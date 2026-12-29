import { useLocation } from 'react-router';
import { useMe, useSessions } from '../db';
import { type Item, repsOf } from '../engine';
import { Living } from '../figure/living';
import { CHEER } from '../figure/scenes/cheer';
import { days, sessionScore, streak } from '../progress';
import { useText } from '../text';
import { today } from '../text/dates';
import { Button, ButtonLink } from '../ui/button';
import { HomeScreenOffer } from '../ui/home-screen';
import { Icon } from '../ui/icon';
import { Ring } from '../ui/ring';
import { Title } from '../ui/screen';
import { useGoHome } from './go-home';
import { PhaseLight } from './phase-light';

/** What the session hands over. `home`: so many steps back is Home. */
export type Finish = { done: number; target: number; home?: number };

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);
export const finishOf = (items: Item[], done: number[]): Finish => ({
  done: sum(done),
  target: sum(items.map(repsOf)),
});

export function FinishedScreen() {
  const text = useText();
  const me = useMe();
  const goHome = useGoHome();
  const finish = useLocation().state as Finish | null;
  const percent = finish && Math.max(1, sessionScore(finish)); // one of 200 is not nothing

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
      <PhaseLight light="green" />
      <div className="flex flex-1 animate-in flex-col items-center justify-center gap-5 py-4 tall:py-8">
        {/* As large as there is room for: the button below has to be in sight. */}
        <div className="grid max-h-68 min-h-28 w-full flex-[1_1_7rem] place-items-center [container-type:size]">
          <Ring
            part={(percent ?? 100) / 100}
            thick={5}
            className="w-[min(100cqw,100cqh)] aspect-square"
          >
            <span className="stage size-[84%] overflow-hidden rounded-full">
              <Living
                scene={CHEER}
                act="show"
                className="mx-auto h-full w-[133%] -translate-x-[12.4%]"
              />
            </span>
          </Ring>
        </div>
        <div className="grid gap-2">
          <Title className="tall:text-3xl">
            {percent === 100 ? text.finished_all : text.finished_some}
          </Title>
          {percent !== null && <p className="text-lg text-soft">{text.finished_part(percent)}</p>}
        </div>
        {finish && <Facts done={finish.done} />}
      </div>
      <div className="grid grid-cols-1 gap-2.5">
        <Button onClick={goHome}>{text.done}</Button>
        {me?.is_guest && (
          <ButtonLink look="second" to="/save">
            {text.title_account}
          </ButtonLink>
        )}
        <HomeScreenOffer />
      </div>
    </main>
  );
}

/** Two beside each other, also on the smallest phone. */
const FACT = 'surface flex max-w-44 flex-[1_1_8rem] flex-col-reverse justify-end px-3 py-3.5';

function Facts({ done }: { done: number }) {
  const text = useText();
  const sessions = useSessions();
  if (!sessions) return null;
  const inARow = streak(
    days(sessions).map(({ date }) => date),
    today(),
  );
  return (
    <dl className="flex w-full flex-wrap justify-center gap-3">
      <div className={FACT}>
        <dt className="text-sm text-soft">{text.finished_times(done)}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{done}</dd>
      </div>
      {inARow > 0 && (
        <div className={FACT}>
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
