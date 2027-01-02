import { type ReactNode, useRef, useState } from 'react';
import type { Outcome } from '../db';
import { type Texts, useText } from '../text';
import { Confirm } from '../ui/confirm';
import { useIsHere } from '../ui/use-leave';
import { Words } from '../ui/words';

/** The review build has no server: whoever needs one says so. */
export const NO_SERVER = import.meta.env.MODE === 'review';
export const NoServer = () => useText().no_server;

export type Refusal = Extract<Outcome, { ok: false }>;
type Action = (options: { drop?: boolean }) => Promise<Outcome>;
/** Asking never throws because of the server, but it can when the phone is full or another tab asleep. */
export const BROKEN: Refusal = { ok: false, code: 'server_error' };

export function problemText({ code, field }: Refusal, text: Texts): string {
  if (code === 'invalid') {
    if (field === 'username') return text.error_username;
    if (field === 'password') return text.password_short;
  }
  const known: Partial<Record<Refusal['code'], string>> = {
    no_internet: text.error_no_internet,
    not_sent: text.error_not_sent,
    wrong_sign_in: text.error_wrong_sign_in,
    username_taken: text.error_username_taken,
    weak_password: text.password_short,
    google_refused: text.error_google_refused,
    other_google: text.error_other_google,
    too_many: text.error_too_many,
  };
  return known[code] ?? text.error_other;
}

/**
 * Runs something that needs the server, one at a time. `view` shows what went wrong, and the
 * question whether changes that are not online may be lost. `before`: what went wrong already.
 */
export function useServer(onDone: () => void, before: Refusal | null = null) {
  const text = useText();
  const running = useRef(false);
  const isHere = useIsHere();
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState(before);
  const [asking, setAsking] = useState<{ action: Action; leaving: boolean } | null>(null);

  const run = async (action: Action, leaving: boolean, drop = false) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setRefusal(null);
    const outcome = await action(drop ? { drop } : {}).catch(() => BROKEN);
    running.current = false;
    if (!isHere()) return;
    setBusy(false);
    if (outcome.ok) onDone();
    else if (outcome.code === (leaving ? 'not_sent' : 'others_waiting')) {
      setAsking({ action, leaving });
    } else setRefusal(outcome);
  };

  const view: ReactNode = (
    <>
      <div role="alert" className="text-coral empty:hidden">
        {refusal && <Words>{problemText(refusal, text)}</Words>}
      </div>
      {asking && (
        <Confirm
          title={asking.leaving ? text.sign_out_title : text.others_title}
          no={text.cancel}
          yes={asking.leaving ? text.sign_out_anyway : text.drop_and_go_on}
          onNo={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            void run(asking.action, asking.leaving, true);
          }}
        >
          {asking.leaving ? text.sign_out_more : text.others_more}
        </Confirm>
      )}
    </>
  );
  return {
    run: (action: Action) => void run(action, false),
    /** For signing out, where the changes in question are the user's own. */
    leave: (action: Action) => void run(action, true),
    busy,
    refused: !!refusal,
    view,
  };
}
