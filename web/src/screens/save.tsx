import { saveProgress, useMe } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { HomeScreenOffer } from '../ui/home-screen';
import { Screen } from '../ui/screen';
import { AccountForm } from './account-form';
import { NO_SERVER, NoServer } from './use-server';
import { GladCoach, WithCoach } from './with-coach';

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
            {text.to_plan}
          </ButtonLink>
        }
      >
        <GladCoach />
        <p className="text-soft">{me.is_demo ? text.is_demo : text.saved_more}</p>
        <HomeScreenOffer />
      </Screen>
    );
  }
  return (
    <Screen back wide title={text.title_save}>
      <WithCoach>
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
      </WithCoach>
    </Screen>
  );
}
