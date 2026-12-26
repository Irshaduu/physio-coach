import { useLocation } from 'react-router';
import { useMe } from '../db';
import { sessionScore } from '../progress';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { HomeScreenOffer } from '../ui/home-screen';
import { Icon } from '../ui/icon';
import { Title } from '../ui/screen';

/** What the Coach screen hands over. */
export type Finish = { done: number; target: number };

export function FinishedScreen() {
  const text = useText();
  const me = useMe();
  const finish = useLocation().state as Finish | null;
  // One of 200 is not nothing.
  const percent = finish && Math.max(finish.done ? 1 : 0, sessionScore(finish));

  const nothing = finish?.done === 0;
  let title = text.title_finished;
  if (nothing) title = text.finished_none;
  else if (percent !== null) title = percent === 100 ? text.finished_all : text.finished_some;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8">
        {!nothing && (
          <span className="grid size-24 place-items-center rounded-full bg-deep-green text-green">
            <Icon name="done" size={52} />
          </span>
        )}
        <Title>{title}</Title>
        {percent !== null && (
          <p className="text-xl text-soft">
            {nothing ? text.finished_nothing : text.finished_part(percent)}
          </p>
        )}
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
