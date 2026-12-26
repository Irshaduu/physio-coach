import { useEffect, useRef, useState } from 'react';
import type { Me } from '../api/types';
import { LIMITS, saveMe, useMe } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Choice } from '../ui/choice';
import { FIELD } from '../ui/field';
import { HomeScreenOffer } from '../ui/home-screen';
import { Screen } from '../ui/screen';
import { LanguageChoice } from './first-time';
import { AccountPart } from './me-account';
import { MeNews } from './me-news';
import { VoiceChoices } from './me-voice';

export function MeScreen() {
  const text = useText();
  const me = useMe();
  return (
    <Screen tabbed title={text.title_me}>
      {me && (
        <div className="grid grid-cols-1 gap-6">
          <MeNews />
          {me.is_guest && <KeepSafe />}
          <NameField me={me} />
          <LanguageChoice />
          <VoiceChoices />
          <Choice
            label={text.sessions_a_day}
            value={me.daily_goal}
            options={([1, 2, 3] as const).map((value) => ({ value, name: String(value) }))}
            onChange={(daily_goal) => void saveMe({ daily_goal })}
          />
          <HomeScreenOffer />
          <details className="rounded-card bg-card px-4">
            <summary className="flex min-h-13.5 cursor-pointer items-center font-semibold">
              {text.about}
            </summary>
            <div className="grid grid-cols-1 gap-3 pb-4 text-soft">
              <p>{text.about_safety}</p>
              <p>{text.about_private}</p>
              <p>{text.about_voice}</p>
              <p>{text.about_delete}</p>
            </div>
          </details>
          <AccountPart me={me} />
        </div>
      )}
    </Screen>
  );
}

function KeepSafe() {
  const text = useText();
  return (
    <section className="grid grid-cols-1 gap-3 rounded-card bg-deep-green p-4">
      <div>
        <h2 className="text-lg font-bold">{text.keep_safe}</h2>
        <p>{text.keep_safe_more}</p>
      </div>
      <ButtonLink to="/save">{text.title_save}</ButtonLink>
      <ButtonLink look="text" to="/sign-in" className="-my-1 !text-ink">
        {text.have_account}
      </ButtonLink>
    </section>
  );
}

const PAUSE_IN_TYPING = 600;

/** Saves by itself: after a pause in typing, and when the field, the screen or the app is left. */
function NameField({ me }: { me: Me }) {
  const text = useText();
  const [typed, setTyped] = useState<string | null>(null);
  const unsaved = useRef<string | null>(null);
  const timer = useRef(0);

  const save = () => {
    clearTimeout(timer.current);
    if (unsaved.current === null) return;
    void saveMe({ name: unsaved.current.trim() });
    unsaved.current = null;
  };
  const latest = useRef(save);
  useEffect(() => {
    const save = () => latest.current();
    document.addEventListener('visibilitychange', save); // phones may close a hidden app
    return () => {
      document.removeEventListener('visibilitychange', save);
      save();
    };
  }, []);

  return (
    <div>
      <label htmlFor="my-name" className="mb-1.5 block font-semibold">
        {text.my_name}
      </label>
      <input
        id="my-name"
        className={FIELD}
        value={typed ?? me.name}
        maxLength={LIMITS.person}
        autoComplete="given-name"
        aria-describedby="my-name-more"
        onChange={(event) => {
          setTyped(event.target.value);
          unsaved.current = event.target.value;
          clearTimeout(timer.current);
          timer.current = window.setTimeout(save, PAUSE_IN_TYPING);
        }}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      <p id="my-name-more" className="mt-1.5 text-soft">
        {text.my_name_more}
      </p>
    </div>
  );
}
