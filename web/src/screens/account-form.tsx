import { type SubmitEvent, useState } from 'react';
import { type Outcome, withGoogle } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
import { FIELD } from '../ui/field';
import { GoogleButton, HAS_GOOGLE } from '../ui/google-button';
import { useServer } from './use-server';

type AccountFormProps = {
  /** A new password has rules; an old one only has to be right. */
  isNew: boolean;
  or: string;
  submit: string;
  username?: string;
  send: (username: string, password: string, options: { drop?: boolean }) => Promise<Outcome>;
  onDone: () => void;
};

/** Google first, then username and password: for Save my progress and for Sign in. */
export function AccountForm({ isNew, or, submit, send, onDone, ...props }: AccountFormProps) {
  const text = useText();
  const server = useServer(onDone);
  const [google, setGoogle] = useState(HAS_GOOGLE);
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
        <div className="grid grid-cols-1 gap-2 text-center">
          <GoogleButton
            onCredential={(credential) => server.run((options) => withGoogle(credential, options))}
            onMissing={() => setGoogle(false)}
          />
          {isNew && <p className="text-soft">{text.google_safe}</p>}
          <h2 className="mt-3 text-left font-semibold">{or}</h2>
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-3.5">
        <div>
          <label htmlFor="username" className="mb-1.5 block font-semibold">
            {text.username}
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
          <label htmlFor="password" className="mb-1.5 block font-semibold">
            {text.password}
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
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
              className="size-5 accent-green"
            />
            {text.show_password}
          </label>
          {isNew && !missing && !server.refused && (
            <p id="password-rule" className="text-soft">
              {text.password_rule}
            </p>
          )}
        </div>
        {missing && (
          <p role="alert" className="text-red">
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
