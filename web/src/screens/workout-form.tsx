import { type SubmitEvent, useRef, useState } from 'react';
import {
  type DraftPhoto,
  deleteWorkout,
  forgetDraft,
  keepDraft,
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
import { Screen, useBack } from '../ui/screen';
import { Numbers } from './numbers';
import { blobOf, PhotoField, usePhoto } from './photo-field';

function firstDraft(entry: ListEntry | undefined): WorkoutDraft {
  if (!entry) return { id: newId(), name: '', description: '', ...STARTING_NUMBERS };
  const { workout, reps, hold_seconds, rest_seconds } = entry;
  const { id, name, description } = workout;
  return { id, name, description, reps, hold_seconds, rest_seconds };
}

/** A form that was left half-filled, or null. */
export type Kept = { draft: WorkoutDraft; photo: DraftPhoto } | null;

/** Without an entry: a new workout. Of a ready-made one only the numbers can change. */
export function WorkoutForm({ entry, kept }: { entry?: ListEntry; kept: Kept }) {
  const text = useText();
  const language = useLanguage();
  const goBack = useBack();
  const of = entry?.workout.id ?? 'new';
  const [draft, setDraft] = useState(() => {
    // Always an ID of its own, or two tabs with the same half-filled form would make one workout.
    if (kept) return entry ? kept.draft : { ...kept.draft, id: newId() };
    return firstDraft(entry);
  });
  const latest = useRef({ draft, photo: kept?.photo }); // also for what is typed while it saves
  const keep = () => {
    const { draft, photo } = latest.current;
    keepDraft(of, draft, photo).catch(() => {}); // a full phone must not stop anybody from typing
  };
  const photo = usePhoto(entry?.photo ?? null, kept?.photo, (photo) => {
    latest.current.photo = photo;
    keep();
  });
  const [problem, setProblem] = useState<'name' | 'full' | null>(null);
  const saving = useRef(false);
  const nameField = useRef<HTMLInputElement>(null);
  const howField = useRef<HTMLTextAreaElement>(null);
  const ready = entry && !entry.workout.mine;

  const change = (some: Partial<WorkoutDraft>) => {
    latest.current.draft = { ...latest.current.draft, ...some };
    setDraft(latest.current.draft);
    keep();
  };

  const nameMissing = () => {
    if (latest.current.draft.name.trim()) return false;
    setProblem('name');
    nameField.current?.focus();
    return true;
  };

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving.current || nameMissing()) return;
    saving.current = true;
    try {
      const picture = await photo.result().catch(() => 'failed' as const);
      if (picture === 'failed' || nameMissing()) return; // the photo field says so
      await saveWorkout(latest.current.draft, picture && blobOf(picture));
      await forgetDraft(of);
      goBack();
    } catch {
      setProblem('full');
    } finally {
      saving.current = false;
    }
  };

  const remove = () => {
    void deleteWorkout(draft.id);
    void forgetDraft(of);
    goBack();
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
