import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Me } from '../api/types';
import { deleteAccount, leaveDemo, signOut, withGoogle } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { GoogleButton, HAS_GOOGLE } from '../ui/google-button';
import { useServer } from './use-server';

/** At the bottom of Me: what a guest, an account or the demo can do with itself. */
export function AccountPart({ me }: { me: Me }) {
  const text = useText();
  const navigate = useNavigate();
  const server = useServer(() => navigate('/', { replace: true }));
  const [deleting, setDeleting] = useState(false);

  if (me.is_demo) {
    return (
      <section className="grid grid-cols-1 gap-3">
        <p className="text-soft">{text.is_demo}</p>
        {server.view}
        <Button look="second" aria-disabled={server.busy} onClick={() => server.run(leaveDemo)}>
          {text.leave_demo}
        </Button>
      </section>
    );
  }
  return (
    <section className="grid grid-cols-1 gap-3">
      {!me.is_guest && (
        <>
          <div>
            <h2 className="font-semibold">{text.account}</h2>
            <p className="text-soft wrap-anywhere">
              {me.username ? text.signed_in_as(me.username) : text.signed_in_google}
            </p>
          </div>
          {HAS_GOOGLE && !me.has_google && <AddGoogle />}
          <Button look="second" aria-disabled={server.busy} onClick={() => server.leave(signOut)}>
            {server.busy ? text.please_wait : text.sign_out}
          </Button>
        </>
      )}
      {server.view}
      <Button look="danger" onClick={() => setDeleting(true)}>
        {me.is_guest ? text.delete_everything : text.delete_account}
      </Button>
      {deleting && (
        <Confirm
          title={me.is_guest ? text.delete_everything_title : text.delete_account_title}
          no={text.keep}
          yes={text.yes_delete}
          onNo={() => setDeleting(false)}
          onYes={() => {
            setDeleting(false);
            server.run(deleteAccount);
          }}
        >
          {me.is_guest ? text.delete_everything_more : text.delete_account_more}
        </Confirm>
      )}
    </section>
  );
}

/** Google's script is loaded only after a tap. When it is added, this part goes away by itself. */
function AddGoogle() {
  const text = useText();
  const server = useServer(() => {});
  const [state, setState] = useState<'closed' | 'open' | 'missing'>('closed');
  return (
    <div className="grid grid-cols-1 gap-2">
      <p className="text-soft">{text.add_google_more}</p>
      {state === 'open' ? (
        <GoogleButton
          onCredential={(credential) => server.run((options) => withGoogle(credential, options))}
          onMissing={() => setState('missing')}
        />
      ) : (
        <Button look="second" onClick={() => setState('open')}>
          {text.add_google}
        </Button>
      )}
      {state === 'missing' && (
        <p role="alert" className="text-red">
          {text.error_no_internet}
        </p>
      )}
      {server.view}
    </div>
  );
}
