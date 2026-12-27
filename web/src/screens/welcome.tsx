import { useEffect, useState } from 'react';
import { Living } from '../figure/living';
import type { Scene } from '../figure/scene';
import { SCENES } from '../figure/scenes';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { Brand } from '../ui/logo';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { LanguageChoice } from './choices';
import { SecondsFrame } from './seconds-frame';

/** Today while there is no exercise in the plan yet: what the app does, shown by the coach. */
export function Welcome() {
  const text = useText();
  return (
    <Screen
      tabbed
      wide
      title={<span className="sr-only">{text.welcome_title}</span>}
      top={
        // On a computer the bar at the side has both.
        <div className="flex items-center justify-between gap-3 desk:hidden">
          <Brand />
          <div className="min-w-0 max-w-52 flex-1">
            <LanguageChoice quiet />
          </div>
        </div>
      }
    >
      <div className="-mt-6 grid grid-cols-1 items-center gap-x-14 gap-y-4 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] desk:gap-y-14">
        <Preview />
        {/* The main button is a child of the whole column, so it can stay in sight on small phones. */}
        <div className="flex flex-col gap-3 text-center desk:order-first desk:text-left">
          <p
            aria-hidden="true"
            className="text-3xl leading-[1.12] font-semibold tracking-tight text-balance desk:text-4xl"
          >
            {text.welcome_title}
          </p>
          <p className="mb-1 text-soft desk:mb-4 desk:text-lg">{text.welcome_more}</p>
          <div className="z-10 -mx-5 px-5 roomy:pocket:sticky roomy:pocket:bottom-(--tabs) roomy:pocket:bg-linear-to-t roomy:pocket:from-ground roomy:pocket:from-70% roomy:pocket:to-transparent roomy:pocket:pt-5 roomy:pocket:pb-3 desk:mx-0 desk:px-0">
            <div className="text-left *:not-empty:mb-2 desk:max-w-sm">
              <UndoMessage />
            </div>
            <ButtonLink to="/exercises" className="w-full desk:max-w-sm">
              {text.welcome_choose}
            </ButtonLink>
          </div>
          <ButtonLink look="second" to="/new" className="desk:max-w-sm">
            {text.welcome_own}
          </ButtonLink>
          <ButtonLink look="text" to="/sign-in" className="desk:max-w-sm">
            {text.have_account}
          </ButtonLink>
          <Promises />
        </div>
        <HowItWorks />
      </div>
    </Screen>
  );
}

function Promises() {
  const text = useText();
  return (
    <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-soft desk:justify-start">
      {[text.welcome_free, text.welcome_no_sign_up, text.welcome_offline].map((promise) => (
        <li key={promise} className="flex items-center gap-1.5">
          <span className="text-green">
            <Icon name="done" size={16} />
          </span>
          {promise}
        </li>
      ))}
    </ul>
  );
}

const HOLD = 5;
const RELAX = 3;
const TIMES = 4; // then it rests: nothing runs for ever

/** The coach at work, as in a real session: it holds, counts and lets go. */
function Preview() {
  const text = useText();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= TIMES * (HOLD + RELAX) + HOLD) return;
    const timer = setTimeout(() => setStep(step + 1), 1000);
    return () => clearTimeout(timer);
  }, [step]);
  const at = step % (HOLD + RELAX);
  const holds = at > 0 && at <= HOLD;
  const second = holds ? at : at === 0 ? 1 : HOLD + RELAX + 1 - at;
  return (
    <div
      aria-hidden="true"
      className={`mx-auto w-full max-w-md desk:max-w-[36rem] ${holds ? 'text-green' : 'text-sky'}`}
    >
      <SecondsFrame
        second={second}
        of={holds ? HOLD : RELAX}
        className="h-[25dvh] min-h-28 desk:h-auto desk:aspect-4/3"
      >
        <Living
          scene={SCENES['straight-leg-raise'] as Scene}
          act={holds ? 'hold' : 'rest'}
          fills
          className="size-full p-1.5"
        />
      </SecondsFrame>
      <p className="mt-2 flex items-center justify-between px-1 text-2xl leading-none font-semibold desk:mt-4 desk:text-4xl">
        <span>{holds ? text.hold : text.relax}</span>
        <span className="text-4xl font-bold text-ink tabular-nums desk:text-[5.5rem]">
          {second}
        </span>
      </p>
    </div>
  );
}

function HowItWorks() {
  const text = useText();
  const steps = [
    ['exercises', text.welcome_step_1, text.welcome_step_1_more],
    ['voice', text.welcome_step_2, text.welcome_step_2_more],
    ['progress', text.welcome_step_3, text.welcome_step_3_more],
  ] as const;
  return (
    <section className="mt-3 desk:col-span-2 desk:mt-0">
      <h2 className="mb-3 desk:mb-5">{text.welcome_how}</h2>
      <ol className="grid grid-cols-1 gap-3 desk:grid-cols-3 desk:gap-5">
        {steps.map(([icon, name, more], index) => (
          <li key={icon} className="surface flex gap-4 p-5 desk:flex-col">
            <span className="grid size-12 flex-none place-items-center rounded-full bg-raised text-green">
              <Icon name={icon} />
            </span>
            <span className="min-w-0 wrap-anywhere">
              <strong className="block text-lg font-semibold">
                {index + 1}. {name}
              </strong>
              <span className="text-soft">{more}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
