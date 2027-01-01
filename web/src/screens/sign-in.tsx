import { useNavigate } from 'react-router';
import { signIn, useMe } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Screen } from '../ui/screen';
import { AccountForm } from './account-form';
import { NO_SERVER, NoServer } from './use-server';
import { WithCoach } from './with-coach';

export function SignInScreen() {
  const text = useText();
  const navigate = useNavigate();
  const username = useMe()?.username;
  return (
    <Screen back wide title={text.title_sign_in}>
      <WithCoach>
        {NO_SERVER ? (
          <p className="text-soft">
            <NoServer />
          </p>
        ) : (
          <AccountForm
            isNew={false}
            submit={text.title_sign_in}
            username={username ?? ''}
            send={signIn}
            onDone={() => navigate('/', { replace: true })}
          />
        )}
        {!username && (
          <ButtonLink look="text" to="/save" replace>
            {text.need_account}
          </ButtonLink>
        )}
      </WithCoach>
    </Screen>
  );
}
