import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { readList, withGoogle } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { GoogleButton, placeBeforeGoogle } from '../ui/google-button';
import { Screen } from '../ui/screen';
import { type Refusal, useServer } from './use-server';

/** Google has sent somebody back to here. The server knows by now who it is, see `withGoogle`. */
export function GoogleScreen() {
  const text = useText();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const problem = params.get('problem'); // what went wrong on the way
  const wasCancelled = problem === 'cancelled';
  const [tried, setTried] = useState(!!problem && !wasCancelled);
  const place = useRef('/');
  const begun = useRef(false);

  const server = useServer(
    async () => {
      // Without a plan there is only one thing to do next.
      const isEmpty = place.current === '/' && !(await readList()).length;
      navigate(isEmpty ? '/exercises' : place.current, { replace: true });
    },
    tried ? { ok: false, code: problem as Refusal['code'] } : null,
  );

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const before = placeBeforeGoogle();
    if (before === '/me' || before === '/save') place.current = before;
    if (wasCancelled) navigate(before, { replace: true });
    else if (!problem) {
      server.run(withGoogle);
      setTried(true);
    }
  });

  const isOver = tried && !server.busy;
  return (
    <Screen
      title={isOver ? text.title_sign_in : text.please_wait}
      foot={
        isOver && (
          <>
            <GoogleButton />
            <ButtonLink look="second" to="/" replace>
              {text.to_home}
            </ButtonLink>
          </>
        )
      }
    >
      {server.view}
    </Screen>
  );
}
