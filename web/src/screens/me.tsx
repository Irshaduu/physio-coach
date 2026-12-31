import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Me } from '../api/types';
import { LIMITS, saveMe, saveSettings, useMe, useSettings } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Choice } from '../ui/choice';
import { FIELD } from '../ui/field';
import { HomeScreenOffer } from '../ui/home-screen';
import { Icon, type IconName } from '../ui/icon';
import { Screen } from '../ui/screen';
import { LanguageChoice, LookChoice } from './choices';
import { AccountPart } from './me-account';
import { MeNews } from './me-news';

export function MeScreen() {
  const text = useText();
  const me = useMe();
  return (
    <Screen tabbed wide title={text.title_me}>
      {me && (
        <div className="grid grid-cols-1 gap-5 desk:grid-cols-2 desk:items-start desk:gap-7">
          <div className="grid grid-cols-1 gap-5 desk:gap-7">
            <MeNews />
            <Help />
            {me.is_guest && <KeepSafe />}
            <Group icon="phone" name={text.the_app}>
              <LanguageChoice />
              <LookChoice />
              <HomeScreenOffer />
            </Group>
            <Group icon="me" name={text.you}>
              <NameField me={me} />
              <Choice
                label={text.sessions_a_day}
                value={me.daily_goal}
                options={([1, 2, 3] as const).map((value) => ({ value, name: String(value) }))}
                onChange={(daily_goal) => void saveMe({ daily_goal })}
              />
              <BreakChoice />
            </Group>
          </div>
          <div className="grid grid-cols-1 gap-5 desk:gap-7">
            <Group icon="safe" name={text.about}>
              <div className="grid grid-cols-1 gap-3 text-soft">
                <p className="text-ink">{text.about_safety}</p>
                <Link
                  to="/privacy"
                  className="flex min-h-12 items-center self-start font-medium text-green"
                >
                  {text.about_more}
                </Link>
              </div>
            </Group>
            <Group icon="leave" name={text.account}>
              <AccountPart me={me} />
            </Group>
          </div>
        </div>
      )}
    </Screen>
  );
}

function Group({ icon, name, children }: { icon: IconName; name: string; children: ReactNode }) {
  return (
    <section className="surface grid grid-cols-1 gap-5 p-5 desk:p-6">
      <h2 className="flex items-center gap-2.5">
        <span className="text-green">
          <Icon name={icon} />
        </span>
        {name}
      </h2>
      {children}
    </section>
  );
}

/** On a computer it stands in the bar at the side. */
function Help() {
  const text = useText();
  return (
    <Link to="/ask" className="surface flex items-center gap-3.5 p-5 desk:hidden">
      <span className="text-green">
        <Icon name="ask" />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-xl leading-tight font-semibold">{text.ask_title}</strong>
        <span className="text-soft">{text.ask_more}</span>
      </span>
      <span className="text-soft">
        <Icon name="next" size={20} />
      </span>
    </Link>
  );
}

function KeepSafe() {
  const text = useText();
  return (
    <section className="surface stage grid grid-cols-1 gap-4 p-5 desk:p-6">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 flex-none place-items-center rounded-full bg-ground/50 text-green max-[22rem]:hidden">
          <Icon name="safe" />
        </span>
        <div className="min-w-0">
          <h2 className="wrap-anywhere">{text.keep_safe}</h2>
          <p className="text-ink/85">{text.keep_safe_more}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-1">
        <ButtonLink to="/save">{text.title_account}</ButtonLink>
        <ButtonLink look="text" to="/sign-in">
          {text.have_account}
        </ButtonLink>
      </div>
    </section>
  );
}

function BreakChoice() {
  const text = useText();
  const { break_seconds } = useSettings();
  return (
    <Choice
      label={text.break_seconds}
      value={break_seconds}
      options={[15, 30, 60].map((value) => ({ value, name: `${value} ${text.seconds_short}` }))}
      onChange={(next) => void saveSettings({ break_seconds: next })}
    />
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
      <label htmlFor="my-name" className="mb-2 block font-medium">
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
      <p id="my-name-more" className="mt-1.5 text-sm text-soft">
        {text.my_name_more}
      </p>
    </div>
  );
}
