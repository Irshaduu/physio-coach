import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { readDraft, useWorkout } from '../db';
import { exerciseOf } from '../library';
import { useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Screen } from '../ui/screen';
import { type Kept, WorkoutForm } from './workout-form';

/** Both /new and /workouts/:id: the same form, empty or filled. */
export function EditScreen() {
  const { id } = useParams();
  if (!id) return <NewWorkout />;
  if (exerciseOf(id)) return <Navigate to={`/exercises/${id}`} replace />;
  return <ChangeWorkout key={id} id={id} />;
}

/** What was typed here before and not saved. undefined: still reading. */
function useKept(of: string): Kept | undefined {
  const [kept, setKept] = useState<Kept>();
  useEffect(() => {
    readDraft(of).then(setKept, () => setKept(null));
  }, [of]);
  return kept;
}

function NewWorkout() {
  const text = useText();
  const kept = useKept('new');
  if (kept === undefined) return <Screen back title={text.title_new} />;
  return <WorkoutForm kept={kept} />;
}

function ChangeWorkout({ id }: { id: string }) {
  const text = useText();
  const entry = useWorkout(id, true);
  const kept = useKept(id);
  if (entry && kept !== undefined) return <WorkoutForm entry={entry} kept={kept} />;
  return (
    <Screen
      back
      title={text.title_change}
      foot={
        entry === null && (
          <ButtonLink to="/" replace>
            {text.to_home}
          </ButtonLink>
        )
      }
    >
      {entry === null && <p className="text-soft">{text.not_in_list}</p>}
    </Screen>
  );
}
