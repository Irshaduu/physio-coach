import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  deleteWorkout,
  LIMITS,
  type ListEntry,
  STARTING_NUMBERS,
  saveWorkout,
  type WorkoutDraft,
} from '../db';
import { newId } from '../id';
import { useLanguage, useText, workoutDescription, workoutName } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { FIELD } from '../ui/field';
import { Screen } from '../ui/screen';
import { forgetDraft, keepDraft, keptDraft } from './draft';
import { Numbers } from './numbers';
import { PhotoField, usePhoto } from './photo-field';

function firstDraft(entry: ListEntry | undefined): WorkoutDraft {
  if (!entry) return { id: newId(), name: '', description: '', ...STARTING_NUMBERS };
  const { workout, reps, hold_seconds, rest_seconds } = entry;
  const { id, name, description } = workout;
  return { id, name, description, reps, hold_seconds, rest_seconds };
}

/** Without an entry: a new workout. Of a ready-made one only the numbers can change. */
export function WorkoutForm({ entry }: { entry?: ListEntry }) {
  const text = useText();
  const language = useLanguage();
  const navigate = useNavigate();
  const kept = entry?.workout.id ?? 'new';
  const [draft, setDraft] = useState(() => keptDraft(kept) ?? firstDraft(entry));
  const photo = usePhoto(entry?.photo ?? null);
  const [problem, setProblem] = useState<'name' | 'full' | null>(null);
  const saving = useRef(false);
  const nameField = useRef<HTMLInputElement>(null);
  const howField = useRef<HTMLTextAreaElement>(null);
  const ready = entry && !entry.workout.mine;

  // Going back from a workout that exists means: leave it as it was. A new one waits half-typed.
  useEffect(() => {
    if (kept !== 'new') return () => forgetDraft(kept);
  }, [kept]);

  const change = (some: Partial<WorkoutDraft>) => {
    const next = { ...draft, ...some };
    setDraft(next);
    keepDraft(kept, next);
  };

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving.current) return;
    if (!draft.name.trim()) {
      setProblem('name');
      nameField.current?.focus();
      return;
    }
    saving.current = true;
    try {
      const picture = await photo.result().catch(() => 'failed' as const);
      if (picture === 'failed') return; // the photo field says so
      await saveWorkout(draft, picture);
      forgetDraft(kept);
      navigate('/', { replace: true });
    } catch {
      setProblem('full');
    } finally {
      saving.current = false;
    }
  };

  const remove = () => {
    void deleteWorkout(draft.id);
    navigate('/', { replace: true });
  };

  const title = entry ? text.title_change : text.title_new;
  return (
    <Screen
      back
      title={ready ? workoutName(entry.workout, language) : title}
      foot={
        <>
          {problem === 'full' && (
            <p role="alert" className="text-red">
              {text.save_failed}
            </p>
          )}
          <Button type="submit" form="workout">
            {entry ? text.save : text.create}
          </Button>
        </>
      }
    >
      <form id="workout" onSubmit={save} noValidate className="grid grid-cols-1 gap-3.5">
        {ready ? (
          <>
            {entry.photo && (
              <img src={entry.photo} alt="" className="h-44 w-full rounded-card object-cover" />
            )}
            <p className="text-soft">{workoutDescription(entry.workout, language)}</p>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="name" className="mb-1.5 block font-semibold">
                {text.name}
              </label>
              <input
                id="name"
                ref={nameField}
                className={FIELD}
                value={draft.name}
                maxLength={LIMITS.name}
                placeholder={text.name_example}
                autoComplete="off"
                enterKeyHint="next"
                aria-invalid={problem === 'name'}
                aria-describedby={problem === 'name' ? 'name-problem' : undefined}
                onChange={(event) => {
                  setProblem(null);
                  change({ name: event.target.value });
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                  event.preventDefault(); // it would create the workout before the rest is filled in
                  howField.current?.focus();
                }}
              />
              {problem === 'name' && (
                <p id="name-problem" role="alert" className="mt-1.5 text-red">
                  {text.name_missing}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="how" className="mb-1.5 block font-semibold">
                {text.how} <span className="font-normal text-soft">({text.optional})</span>
              </label>
              <textarea
                id="how"
                ref={howField}
                className={`${FIELD} block resize-none field-sizing-content`}
                rows={2}
                value={draft.description}
                maxLength={LIMITS.description}
                placeholder={text.how_example}
                onChange={(event) => change({ description: event.target.value })}
              />
            </div>
            <PhotoField photo={photo} />
          </>
        )}
        <Numbers draft={draft} change={change} startOpen={!!ready} />
      </form>
      {entry ? (
        <Button look="danger" onClick={remove}>
          {ready ? text.take_off_list : text.delete_workout}
        </Button>
      ) : (
        <ButtonLink look="text" to="/ready">
          {text.or_ready}
        </ButtonLink>
      )}
    </Screen>
  );
}
