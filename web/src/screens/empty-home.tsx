import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { HeadTools } from '../ui/head-tools';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { GladCoach, WithCoach } from './with-coach';

/** Home while there is no exercise in the plan. */
export function EmptyHome() {
  const text = useText();
  return (
    <Screen
      tabbed
      wide
      title={text.empty_title}
      top={<HeadTools className="-mt-2 self-end" />}
      foot={<UndoMessage />}
      clear
    >
      <WithCoach>
        <p className="mb-2 text-soft desk:text-lg">{text.empty_more}</p>
        <GladCoach className="mb-2 hidden tall:block desk:hidden" />
        <ButtonLink to="/exercises">{text.welcome_choose}</ButtonLink>
        <ButtonLink look="second" to="/new">
          {text.welcome_own}
        </ButtonLink>
      </WithCoach>
    </Screen>
  );
}
