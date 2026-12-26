import { type ReactNode, useRef, useState } from 'react';
import type { Outcome } from '../db';
import { type Texts, useText } from '../text';
import { Confirm } from '../ui/confirm';

/** The review build has no server: whoever needs one says so. */
export const NO_SERVER = import.meta.env.MODE === 'review';

type Refusal = Extract<Outcome, { ok: false }>;
type Action = (options: { drop?: boolean }) => Promise<Outcome>;

function problemText({ code, field }: Refusal, text: Texts): string {
  if (code === 'invalid') {
    if (field === 'username') return text.error_username;
    if (field === 'password') return text.error_weak_password;
  }
  const known: Partial<Record<Refusal['code'], string>> = {
    no_internet: text.error_no_internet,
    not_sent: text.error_not_sent,
    wrong_sign_in: text.error_wrong_sign_in,
    username_taken: text.error_username_taken,
    weak_password: text.error_weak_password,
    google_refused: text.error_google_refused,
    other_google: text.error_other_google,
    too_many: text.error_too_many,
  };
  return known[code] ?? text.error_other;
}

/**
 * Runs something that needs the server, one at a time. `view` shows what went wrong, and the
 * question whether changes of another person may go.
 */
export function useServer(onDone: () => void) {
  const text = useText();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [asking, setAsking] = useState<Action | null>(null);

  const run = async (action: Action, options: { drop?: boolean } = {}) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setRefusal(null);
    const outcome = await action(options);
    running.current = false;
    setBusy(false);
    if (outcome.ok) onDone();
    else if (outcome.code === 'others_waiting') setAsking(() => action);
    else setRefusal(outcome);
  };

  const view: ReactNode = (
    <>
      <div role="alert" className="text-red empty:hidden">
        {refusal && problemText(refusal, text)}
      </div>
      {asking && (
        <Confirm
          title={text.others_title}
          no={text.cancel}
          yes={text.drop_and_go_on}
          onNo={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            void run(asking, { drop: true });
          }}
        >
          {text.others_more}
        </Confirm>
      )}
    </>
  );
  return { run: (action: Action) => void run(action), busy, view };
}
