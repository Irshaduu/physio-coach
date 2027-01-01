import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { goOnAsGuest } from '../db';
import { Living } from '../figure/living';
import type { Scene } from '../figure/scene';
import { SCENES } from '../figure/scenes';
import { useText } from '../text';
import { Button } from '../ui/button';
import { GoogleButton, useGoogle } from '../ui/google-button';
import { Jessie } from '../ui/jessie-picture';
import { LanguageNames } from '../ui/language-button';
import { Brand } from '../ui/logo';
import { NotSaved } from '../ui/not-saved';
import { Title } from '../ui/screen';
import { Words } from '../ui/words';
import { SecondsFrame } from './seconds-frame';

/**
 * The first page of all: Jessie greets and shows what the app does, and below her is how to go on.
 * Nobody has to sign up. It is there until somebody has chosen once on this phone, and again after
 * signing out.
 */
export function FirstScreen() {
  const text = useText();
  const navigate = useNavigate();
  const google = useGoogle();
  return (
    <main className="player first">
      <div className="[grid-area:top]">
        <NotSaved className="mb-2 rounded-small leading-tight" />
        <div className="flex items-center justify-between gap-2">
          <Brand word="max-[22rem]:sr-only low:sr-only" />
          <LanguageNames />
        </div>
      </div>
      <Preview />
      <div className="mx-auto grid w-full max-w-lg content-end gap-2.5 text-center [grid-area:ways] short:gap-2 low:gap-1.5 desk:mx-0 desk:content-center desk:gap-4">
        <Title className="mb-1 text-xl tall:text-2xl tablet:text-4xl low:mb-0 low:text-lg desk:mb-3 desk:text-3xl broad:text-4xl">
          {text.welcome_title}
        </Title>
        {google && (
          <div className="grid gap-1.5">
            <GoogleButton />
            <Small>{text.google_more}</Small>
          </div>
        )}
        <div className="grid gap-1.5">
          <Button
            className="low:min-h-12 low:px-3"
            onClick={() => {
              void goOnAsGuest();
              navigate('/exercises');
            }}
          >
            {text.no_account}
          </Button>
          <Small>{text.no_account_more}</Small>
        </div>
        <div className="-mb-1 flex flex-wrap justify-center gap-x-2">
          {(
            [
              ['/sign-in', text.title_sign_in],
              ['/privacy', text.privacy],
            ] as const
          ).map(([to, name]) => (
            <Link
              key={to}
              to={to}
              className="grid min-h-12 content-center px-4 font-medium text-green max-[22rem]:px-2 low:px-2 low:text-sm"
            >
              <Words>{name}</Words>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

/** Only where the coach still has room enough. */
function Small({ children }: { children: string }) {
  return <p className="hidden text-sm leading-snug text-soft tall:block">{children}</p>;
}

const GREETS = 4; // seconds
const HOLD = 5;
const RELAX = 3;
const TIMES = 4; // then it rests: nothing runs for ever

/** Jessie says who she is. Then the coach is at work, as in a real session: holds, counts and lets go. */
function Preview() {
  const text = useText();
  const [step, setStep] = useState(-GREETS);
  useEffect(() => {
    if (step >= TIMES * (HOLD + RELAX) + HOLD) return;
    const timer = setTimeout(() => setStep(step + 1), 1000);
    return () => clearTimeout(timer);
  }, [step]);
  const greets = step < 0;
  const at = step % (HOLD + RELAX);
  const holds = greets || (at > 0 && at <= HOLD);
  const second = holds ? at : at === 0 ? 1 : HOLD + RELAX + 1 - at;
  return (
    <div
      aria-hidden="true"
      className={`flex min-h-0 flex-col gap-2 [grid-area:stage] desk:justify-center desk:gap-4 ${holds ? 'text-green' : 'text-sky'}`}
    >
      <SecondsFrame
        second={greets ? 0 : second}
        of={holds ? HOLD : RELAX}
        className="min-h-0 flex-1 desk:aspect-4/3 desk:flex-initial"
      >
        {greets ? (
          <Jessie className="absolute inset-x-0 bottom-0 mx-auto h-[min(100cqh,100cqw)]" />
        ) : (
          <Living
            scene={SCENES['straight-leg-raise'] as Scene}
            act={holds ? 'hold' : 'rest'}
            fills
            className="size-full animate-in p-1.5"
          />
        )}
      </SecondsFrame>
      <p className="flex items-center justify-between px-1 text-2xl leading-none font-semibold low:hidden tiny:portrait:hidden desk:text-4xl">
        <span>{greets ? text.jessie_hello : holds ? text.hold : text.relax}</span>
        {/* Its place is there from the beginning, so that nothing moves. */}
        <span
          className={`text-4xl font-bold text-ink tabular-nums desk:text-count ${greets ? 'invisible' : ''}`}
        >
          {second}
        </span>
      </p>
    </div>
  );
}
