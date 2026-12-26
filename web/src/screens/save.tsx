import { saveProgress, useMe } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { HomeScreenOffer } from '../ui/home-screen';
import { Screen } from '../ui/screen';
import { AccountForm } from './account-form';
import { NO_SERVER, NoServer } from './use-server';

/** Makes a real account of a guest. As soon as it is one, the same screen says that all is safe. */
export function SaveScreen() {
  const text = useText();
  const me = useMe();
  if (me && !me.is_guest) {
    return (
      <Screen
        key="saved"
        title={me.is_demo ? text.title_demo : text.saved_title}
        foot={
          <ButtonLink to="/" replace>
            {text.to_workouts}
          </ButtonLink>
        }
      >
        <p className="text-soft">{me.is_demo ? text.is_demo : text.saved_more}</p>
        <HomeScreenOffer />
      </Screen>
    );
  }
  return (
    <Screen back title={text.title_save}>
      <p className="text-soft">{NO_SERVER ? <NoServer /> : text.save_intro}</p>
      {!NO_SERVER && (
        <AccountForm
          isNew
          or={text.or_password}
          submit={text.title_save}
          send={saveProgress}
          onDone={() => {}}
        />
      )}
    </Screen>
  );
}
