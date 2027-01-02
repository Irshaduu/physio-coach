import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Me } from '../api/types';
import { deleteAccount, leaveDemo, signOut } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { GoogleButton, useGoogle } from '../ui/google-button';
import { Words } from '../ui/words';
import { useServer } from './use-server';

/** At the bottom of Me: what a guest, an account or the demo can do with itself. */
export function AccountPart({ me }: { me: Me }) {
  const text = useText();
  const navigate = useNavigate();
  const server = useServer(() => navigate('/', { replace: true }));
  const google = useGoogle();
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
  // While the server is asked, one button says so: the upper one, if there are two.
  const erase = me.is_guest ? text.delete_everything : text.delete_account;
  return (
    <section className="grid grid-cols-1 gap-3">
      {!me.is_guest && (
        <>
          <p className="text-soft wrap-anywhere">
            <Words>{me.username ? text.signed_in_as(me.username) : text.signed_in_google}</Words>
          </p>
          {google && !me.has_google && (
            <div className="grid grid-cols-1 gap-2">
              <p className="text-soft">
                <Words>{text.add_google_more}</Words>
              </p>
              <GoogleButton />
            </div>
          )}
          <Button look="second" aria-disabled={server.busy} onClick={() => server.leave(signOut)}>
            {server.busy ? text.please_wait : text.sign_out}
          </Button>
        </>
      )}
      {server.view}
      <Button
        look="danger"
        aria-disabled={server.busy}
        onClick={() => !server.busy && setDeleting(true)}
      >
        {me.is_guest && server.busy ? text.please_wait : erase}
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
