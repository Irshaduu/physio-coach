import { saveProgress, useList, useMe } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { InstallButton } from '../ui/home-screen';
import { Screen } from '../ui/screen';
import { AccountForm } from './account-form';
import { NO_SERVER, NoServer } from './use-server';
import { GladCoach, WithCoach } from './with-coach';

/** Makes a real account of a guest. As soon as it is one, the same screen says that all is safe. */
export function SaveScreen() {
  const text = useText();
  const me = useMe();
  const hasPlan = !!useList()?.length;
  if (me && !me.is_guest) {
    return (
      <Screen
        key="saved"
        title={me.is_demo ? text.title_demo : text.saved_title}
        foot={
          <ButtonLink to={hasPlan ? '/' : '/exercises'} replace>
            {hasPlan ? text.to_home : text.welcome_choose}
          </ButtonLink>
        }
      >
        <GladCoach />
        <p className="text-soft">{me.is_demo ? text.is_demo : text.saved_more}</p>
        {me.username && !me.is_demo && (
          <p className="font-medium wrap-anywhere">{text.your_username(me.username)}</p>
        )}
        <InstallButton className="self-start" />
      </Screen>
    );
  }
  return (
    <Screen back wide title={text.title_account}>
      <WithCoach>
        <p className="text-soft">{NO_SERVER ? <NoServer /> : text.save_intro}</p>
        {!NO_SERVER && (
          <AccountForm isNew submit={text.title_account} send={saveProgress} onDone={() => {}} />
        )}
        <ButtonLink look="text" to="/sign-in" replace>
          {text.have_account}
        </ButtonLink>
      </WithCoach>
    </Screen>
  );
}
