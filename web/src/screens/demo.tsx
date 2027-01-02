import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { startDemo, useMe } from '../db';
import { useText } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Screen } from '../ui/screen';
import { BROKEN, NO_SERVER, NoServer, problemText, type Refusal } from './use-server';

/** Its own address, for showing the app to others. Never opens over somebody's own workouts. */
export function DemoScreen() {
  const text = useText();
  const navigate = useNavigate();
  const me = useMe();
  const started = useRef(false);
  const [state, setState] = useState<'busy' | 'in_use' | Refusal>('busy');

  const start = useCallback(async () => {
    setState('busy');
    const outcome = await startDemo().catch(() => BROKEN);
    if (outcome.ok) navigate('/', { replace: true });
    else setState(outcome.code === 'not_sent' ? 'in_use' : outcome);
  }, [navigate]);

  useEffect(() => {
    if (!me || started.current || NO_SERVER) return;
    started.current = true;
    if (me.is_guest || me.is_demo) void start();
    else setState('in_use');
  }, [me, start]);

  const failed = typeof state === 'object';
  let words: ReactNode = state === 'busy' ? text.demo_busy : text.demo_not_empty;
  if (NO_SERVER) words = <NoServer />;
  else if (failed) words = problemText(state, text);
  return (
    <Screen
      title={text.title_demo}
      foot={
        (NO_SERVER || state !== 'busy') && (
          <>
            {failed && <Button onClick={() => void start()}>{text.try_again}</Button>}
            <ButtonLink look={failed ? 'second' : 'main'} to="/" replace>
              {text.to_home}
            </ButtonLink>
          </>
        )
      }
    >
      <p role="status" className="text-soft">
        {words}
      </p>
    </Screen>
  );
}
