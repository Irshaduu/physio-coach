import { useNavigate } from 'react-router';
import { addReady, useReady } from '../db';
import { useLanguage, useText, workoutName } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { PhotoTile } from '../ui/photo-tile';
import { Screen } from '../ui/screen';

/** The ready-made workouts that are not in my list yet. */
export function ReadyScreen() {
  const text = useText();
  const language = useLanguage();
  const navigate = useNavigate();
  const ready = useReady();

  const addAll = async (ids: string[]) => {
    await addReady(ids);
    navigate('/', { replace: true });
  };

  return (
    <Screen
      back
      title={text.title_ready}
      foot={
        ready &&
        (ready.length ? (
          <Button onClick={() => void addAll(ready.map((workout) => workout.id))}>
            {text.add_all(ready.length)}
          </Button>
        ) : (
          <ButtonLink to="/" replace>
            {text.to_workouts}
          </ButtonLink>
        ))
      }
    >
      {ready && <p className="text-soft">{ready.length ? text.ready_intro : text.ready_none}</p>}
      <ul className="grid grid-cols-1 gap-3">
        {ready?.map((workout) => {
          const name = workoutName(workout, language);
          return (
            <li key={workout.id} className="flex items-center gap-3.5 rounded-card bg-card p-2.5">
              <PhotoTile name={name} photo={workout.photo_url} />
              <div className="min-w-0 flex-1">
                <strong className="block text-lg leading-snug wrap-anywhere">{name}</strong>
                <button
                  type="button"
                  aria-label={text.add_name(name)}
                  onClick={() => void addReady([workout.id])}
                  className="-mb-1.5 flex min-h-12 w-full items-center gap-1.5 rounded-field font-semibold text-green"
                >
                  <Icon name="plus" size={20} />
                  {text.add}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
