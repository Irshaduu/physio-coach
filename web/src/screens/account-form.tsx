import { type SubmitEvent, useState } from 'react';
import type { Outcome } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
import { FIELD } from '../ui/field';
import { GoogleButton, useGoogle } from '../ui/google-button';
import { Tick } from '../ui/tick';
import { Words } from '../ui/words';
import { useServer } from './use-server';

type AccountFormProps = {
  /** A new password has rules; an old one only has to be right. */
  isNew: boolean;
  submit: string;
  username?: string;
  send: (username: string, password: string, options: { drop?: boolean }) => Promise<Outcome>;
  onDone: () => void;
};

/** Google first, then username and password: for Make an account and for Sign in. */
export function AccountForm({ isNew, submit, send, onDone, ...props }: AccountFormProps) {
  const text = useText();
  const server = useServer(onDone);
  const google = useGoogle();
  const [typed, setTyped] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const username = typed ?? props.username ?? '';

  const check = () => {
    if (!username.trim()) return text.username_missing;
    if (isNew && username.trim().length < 3) return text.error_username;
    if (!password) return text.password_missing;
    if (isNew && password.length < 8) return text.password_short;
    return null;
  };
  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    const wrong = check();
    setMissing(wrong);
    if (!wrong) server.run((options) => send(username.trim(), password, options));
  };

  return (
    <>
      {google && (
        <div className="grid grid-cols-1 gap-3">
          <GoogleButton />
          <h2 className="mt-1 text-base font-medium">{text.or_username}</h2>
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-3.5">
        <div>
          <label htmlFor="username" className="mb-2 block font-medium">
            <Words>{text.username}</Words>
          </label>
          <input
            id="username"
            className={FIELD}
            value={username}
            maxLength={isNew ? 30 : 150}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-2 block font-medium">
            <Words>{text.password}</Words>
          </label>
          <input
            id="password"
            type={visible ? 'text' : 'password'}
            className={FIELD}
            value={password}
            maxLength={128}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby={isNew ? 'password-rule' : undefined}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Tick label={text.show_password} on={visible} onChange={setVisible} />
          {isNew && !missing && !server.refused && (
            <p id="password-rule" className="text-soft">
              {text.password_rule}
            </p>
          )}
        </div>
        {missing && (
          <p role="alert" className="text-coral">
            {missing}
          </p>
        )}
        {!missing && server.view}
        <Button type="submit" look={google ? 'second' : 'main'} aria-disabled={server.busy}>
          {server.busy ? text.please_wait : submit}
        </Button>
      </form>
    </>
  );
}
