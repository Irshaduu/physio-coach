import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { startSession, useListMinutes, useOpenSession } from '../coach';
import { type ListEntry, useList, useMe, useUndo } from '../db';
import { Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { exerciseOf } from '../library';
import { nameOf, useLanguage, useText } from '../text';
import { longDay } from '../text/dates';
import { Button } from '../ui/button';
import { Icon } from '../ui/icon';
import { LanguageButton } from '../ui/language-button';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { useHour, useToday } from '../ui/use-today';
import { ContinueButton, type OpenSession } from './continue-button';
import { Plan, PlanPicture } from './plan';
import { Tip } from './tip';
import { Week } from './week';
import { Welcome } from './welcome';

export function TodayScreen() {
  const list = useList();
  const open = useOpenSession();
  const minutes = useListMinutes(list);
  const greeting = useGreeting();
  const language = useLanguage();
  const now = useToday();
  const [start, setStart] = useState<HTMLElement | null>(null);
  const far = useOutOfSight(start);
  const gone = useUndo();

  if (!list) return <main className="flex-1" />; // still reading: not the welcome yet
  if (!list.length && !open) return <Welcome />;

  return (
    <Screen
      tabbed
      wide
      title={greeting}
      top={
        <div className="-mt-2.5 -mb-5 flex items-center justify-between gap-3 desk:mt-0 desk:-mb-3.5">
          <p className="text-soft">{longDay(now, language)}</p>
          <LanguageButton className="-mr-2 flex-none px-2 text-green desk:hidden" />
        </div>
      }
      clear={!gone && !far}
      foot={
        <>
          <UndoMessage />
          {far && list.length > 0 && (
            <div className="animate-in desk:hidden">
              {open ? <ContinueButton open={open} /> : <StartButton />}
            </div>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-7 gap-y-6 desk:grid-cols-[minmax(0,1fr)_19.5rem] desk:items-start">
        <aside className="grid grid-cols-1 gap-6 desk:col-start-2 desk:row-span-2 desk:row-start-1">
          <Week />
          <div className="pocket:hidden">
            <Tip />
          </div>
        </aside>
        <Hero list={list} open={open} minutes={minutes} setStart={setStart} />
        <Plan list={list} />
        <div className="desk:hidden">
          <Tip />
        </div>
      </div>
    </Screen>
  );
}

/** Good morning, Asha. */
function useGreeting(): string {
  const text = useText();
  const name = useMe()?.name ?? '';
  const hour = useHour();
  if (hour >= 4 && hour < 12) return text.good_morning(name);
  return hour >= 12 && hour < 17 ? text.good_afternoon(name) : text.good_evening(name);
}

type HeroProps = {
  list: ListEntry[];
  open: OpenSession;
  minutes: number;
  setStart: (place: HTMLElement | null) => void;
};

/** What comes now: the coach shows the first exercise, or the one where somebody stopped. */
function Hero({ list, open, minutes, setStart }: HeroProps) {
  const text = useText();
  const language = useLanguage();
  const entry = (open && list.find((each) => each.workout.id === open.workout_id)) ?? list[0];
  const exercise = entry && exerciseOf(entry.workout.id);
  const scene = exercise && SCENES[exercise.slug];
  return (
    <section className="surface grid grid-cols-1 overflow-hidden desk:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* On the smallest phones only a little of it, so that the button below is in sight. */}
      <div className="stage relative h-[21dvh] min-h-28 tall:h-[27dvh] desk:order-last desk:h-72 pocket:[@media(max-height:37rem)]:h-16 pocket:[@media(max-height:37rem)]:min-h-0">
        {scene ? (
          <Living scene={scene} act="show" fills className="size-full" />
        ) : (
          entry && <PlanPicture entry={entry} className="size-full" />
        )}
      </div>
      <div className="grid content-center gap-4 p-5 desk:p-8">
        <div>
          <h2 className="desk:text-2xl">{open ? text.go_on : text.todays_session}</h2>
          {entry && (
            <p className="mt-1 text-soft">
              {text.exercises_count(list.length)}, {text.minutes(minutes)}
            </p>
          )}
          {entry && !open && (
            <p className="mt-1 line-clamp-2 text-soft pocket:hidden">
              {text.next_workout(nameOf(entry.workout, language))}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <div ref={setStart}>
            {open ? <ContinueButton open={open} /> : list.length > 0 && <StartButton />}
          </div>
          {open && list.length > 0 && <StartButton again />}
        </div>
      </div>
    </section>
  );
}

function StartButton({ again }: { again?: boolean }) {
  const text = useText();
  const navigate = useNavigate();
  return (
    <Button
      look={again ? 'text' : 'main'}
      onClick={() => {
        startSession(); // first: the voice has to start inside the tap
        navigate('/go');
      }}
    >
      {!again && <Icon name="play" size={24} />}
      {again ? text.start_again : text.start}
    </Button>
  );
}

/** True while it is above the screen, or below it, or behind the tabs. */
function useOutOfSight(what: HTMLElement | null): boolean {
  const [far, setFar] = useState(false);
  useEffect(() => {
    if (!what || !('IntersectionObserver' in window)) return;
    let sight: IntersectionObserver | undefined;
    const watch = () => {
      sight?.disconnect();
      const nav = document.querySelector('nav')?.getBoundingClientRect();
      const tabs = nav?.top ? nav.height : 0; // where there is room, they are a bar at the side
      const options = { threshold: [0, 0.9], rootMargin: `0px 0px -${tabs}px 0px` };
      sight = new IntersectionObserver((seen) => {
        setFar((seen.at(-1)?.intersectionRatio ?? 1) < 0.9);
      }, options);
      sight.observe(what);
    };
    watch();
    window.addEventListener('resize', watch); // also when a tablet is turned
    return () => {
      sight?.disconnect();
      window.removeEventListener('resize', watch);
    };
  }, [what]);
  return far;
}
