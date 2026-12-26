import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { startDemo, useMe } from '../db';
import { useText } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Screen } from '../ui/screen';
import { NO_SERVER } from './use-server';

/** Its own address, for showing the app to others. Never opens over somebody's own workouts. */
export function DemoScreen() {
  const text = useText();
  const navigate = useNavigate();
  const me = useMe();
  const started = useRef(false);
  const [state, setState] = useState<'busy' | 'in_use' | 'failed'>('busy');

  const start = useCallback(async () => {
    setState('busy');
    const outcome = await startDemo();
    if (outcome.ok) navigate('/', { replace: true });
    else setState(outcome.code === 'not_sent' ? 'in_use' : 'failed');
  }, [navigate]);

  useEffect(() => {
    if (!me || started.current || NO_SERVER) return;
    started.current = true;
    if (me.is_guest || me.is_demo) void start();
    else setState('in_use');
  }, [me, start]);

  const words = {
    busy: text.demo_busy,
    in_use: text.demo_not_empty,
    failed: text.error_no_internet,
  };
  return (
    <Screen
      title={text.title_demo}
      foot={
        (NO_SERVER || state !== 'busy') && (
          <>
            {state === 'failed' && <Button onClick={() => void start()}>{text.try_again}</Button>}
            <ButtonLink look={state === 'failed' ? 'second' : 'main'} to="/" replace>
              {text.to_workouts}
            </ButtonLink>
          </>
        )
      }
    >
      <p role="status" className="text-soft">
        {NO_SERVER ? text.no_server : words[state]}
      </p>
    </Screen>
  );
}
