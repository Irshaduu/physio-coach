import { addReady, READY, saveMe } from '../db';
import { useLanguage, useText } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Choice } from '../ui/choice';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';

/** The Workouts screen while there is no workout yet. */
export function FirstTime() {
  const text = useText();
  const steps = [
    [text.first_step_1, text.first_step_1_more],
    [text.first_step_2, text.first_step_2_more],
    [text.first_step_3, text.first_step_3_more],
  ];
  return (
    <Screen
      tabbed
      title={text.first_title}
      top={
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="font-bold text-green">PhysioCoach</p>
          <LanguageChoice quiet />
        </div>
      }
      foot={
        <>
          <UndoMessage />
          <ButtonLink to="/new">{text.first_create}</ButtonLink>
          <Button look="second" onClick={() => void addReady(READY.map((each) => each.id))}>
            {text.first_ready}
          </Button>
          <ButtonLink look="text" to="/sign-in" className="-my-1">
            {text.have_account}
          </ButtonLink>
        </>
      }
    >
      <ol className="my-auto grid grid-cols-1 gap-4">
        {steps.map(([step, more], index) => (
          <li key={step} className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="grid size-11 flex-none place-items-center rounded-full bg-deep-green text-xl font-extrabold text-green"
            >
              {index + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-bold leading-snug">{step}</span>
              <span className="block text-soft leading-snug">{more}</span>
            </span>
          </li>
        ))}
      </ol>
    </Screen>
  );
}

export function LanguageChoice({ quiet }: { quiet?: boolean }) {
  return (
    <Choice
      label={useText().language}
      quiet={quiet}
      value={useLanguage()}
      options={[
        { value: 'en', name: 'English', lang: 'en' },
        { value: 'ml', name: 'മലയാളം', lang: 'ml' },
      ]}
      onChange={(language) => void saveMe({ language })}
    />
  );
}
