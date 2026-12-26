import { useParams } from 'react-router';
import { useWorkout } from '../db';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Screen } from '../ui/screen';
import { WorkoutForm } from './workout-form';

/** Both /new and /workouts/:id: the same form, empty or filled. */
export function EditScreen() {
  const { id } = useParams();
  return id ? <ChangeWorkout key={id} id={id} /> : <WorkoutForm />;
}

function ChangeWorkout({ id }: { id: string }) {
  const text = useText();
  const entry = useWorkout(id);
  if (entry) return <WorkoutForm entry={entry} />;
  return (
    <Screen
      back
      title={text.title_change}
      foot={
        entry === null && (
          <ButtonLink to="/" replace>
            {text.to_workouts}
          </ButtonLink>
        )
      }
    >
      {entry === null && <p className="text-soft">{text.not_in_list}</p>}
    </Screen>
  );
}
