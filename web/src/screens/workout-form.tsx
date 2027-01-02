import { type SubmitEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Numbers as Amount } from '../api/types';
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
import { BODY_PARTS } from '../library';
import { nameOf, useLanguage, useText } from '../text';
import { Button } from '../ui/button';
import { FIELD } from '../ui/field';
import { InnerFoot, Screen, useBack } from '../ui/screen';
import { useIsHere } from '../ui/use-leave';
import { DeleteQuestion } from './delete-question';
import { Numbers } from './numbers';
import { blobOf, PhotoField, usePhoto } from './photo-field';
import { newest } from './plan-picture';

function firstDraft(entry: ListEntry | undefined): WorkoutDraft {
  if (!entry) return { id: newId(), name: '', description: '', ...STARTING_NUMBERS };
  const { workout, photo: _, ...numbers } = entry;
  const { id, name, description, body_part } = workout;
  return { id, name, description, body_part, ...numbers };
}

/** A form that was left half-filled, or null. */
export type Kept = { draft: WorkoutDraft; photo: DraftPhoto } | null;

/** For somebody's own exercise. Without an entry: a new one. */
export function WorkoutForm({ entry, kept }: { entry?: ListEntry; kept: Kept }) {
  const text = useText();
  const goBack = useBack();
  const navigate = useNavigate();
  const isHere = useIsHere();
  const of = entry?.workout.id ?? 'new';
  const [draft, setDraft] = useState(() => {
    const first = firstDraft(entry);
    if (!kept) return first;
    // Always an ID of its own, or two tabs with the same half-filled form would make one workout.
    if (!entry) return { ...kept.draft, id: first.id };
    const { name, description, body_part } = kept.draft;
    return { ...first, name, description, body_part }; // with the numbers of now, see `changeNumbers`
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
  const [problem, setProblem] = useState(false);
  const [asks, setAsks] = useState(false); // whether to delete
  const saving = useRef(false);
  const nameField = useRef<HTMLInputElement>(null);
  const howField = useRef<HTMLTextAreaElement>(null);

  const show = (some: Partial<WorkoutDraft>) => {
    latest.current.draft = { ...latest.current.draft, ...some };
    setDraft(latest.current.draft);
  };
  const change = (some: Partial<WorkoutDraft>) => {
    show(some);
    keep();
  };

  const nameMissing = () => {
    if (latest.current.draft.name.trim()) return false;
    setProblem(true);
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
      newest.id = latest.current.draft.id;
      if (!isHere()) return;
      if (entry) goBack();
      else navigate('/', { replace: true }); // there the new one is in sight
    } catch {
      // It did not fit on the phone. App says so on every screen, and this one stays open.
    } finally {
      saving.current = false;
    }
  };

  const numbers = {
    reps: draft.reps,
    hold_seconds: draft.hold_seconds,
    rest_seconds: draft.rest_seconds,
    both_sides: draft.both_sides ?? false,
  };
  /** Those of an exercise in the plan count at once, as with a ready-made one. */
  const changeNumbers = (some: Partial<Amount>) => {
    if (!entry) return change(some);
    show(some);
    const { id, name, description, body_part } = entry.workout; // not what is still being typed
    void saveWorkout({ id, name, description, body_part, ...numbers, ...some });
  };

  const remove = () => {
    void deleteWorkout(draft.id);
    void forgetDraft(of);
    goBack();
  };

  return (
    <Screen back wide title={entry ? text.title_change : text.title_new}>
      <form
        onSubmit={save}
        noValidate
        className="flex flex-1 flex-col gap-5 desk:grid desk:flex-none desk:grid-cols-2 desk:grid-rows-[auto_1fr] desk:items-start desk:gap-x-12"
      >
        <div className="grid grid-cols-1 gap-5 desk:row-span-2">
          <div>
            <label htmlFor="name" className="mb-2 block font-medium">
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
              aria-invalid={problem}
              aria-describedby={problem ? 'name-problem' : undefined}
              onChange={(event) => {
                setProblem(false);
                change({ name: event.target.value });
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                event.preventDefault(); // it would create the workout before the rest is filled in
                howField.current?.focus();
              }}
            />
            {problem && (
              <p id="name-problem" role="alert" className="mt-1.5 text-coral">
                {text.name_missing}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="how" className="mb-2 block font-medium">
              {text.how} <span className="font-normal text-soft">({text.optional})</span>
            </label>
            {/* WebKit makes the empty field one line too low for its example. */}
            <textarea
              id="how"
              ref={howField}
              className={`${FIELD} block min-h-[calc(2lh+1.75rem)] resize-none field-sizing-content max-[21rem]:min-h-[calc(3lh+1.75rem)]`}
              rows={2}
              value={draft.description}
              maxLength={LIMITS.description}
              placeholder={text.how_example}
              onChange={(event) => change({ description: event.target.value })}
            />
          </div>
          <PhotoField photo={photo} />
        </div>
        <div className="grid grid-cols-1 gap-5">
          <section>
            <h2 className="mb-2 text-base font-medium">{text.how_much}</h2>
            <Numbers amount={numbers} change={changeNumbers} sided />
          </section>
          <BodyParts chosen={draft.body_part} onChoose={(body_part) => change({ body_part })} />
          {entry && (
            <Button look="danger" onClick={() => setAsks(true)}>
              {text.delete_workout}
            </Button>
          )}
          {entry && asks && (
            <DeleteQuestion name={entry.workout.name} onNo={() => setAsks(false)} onYes={remove} />
          )}
        </div>
        <InnerFoot>
          <Button type="submit">{entry ? text.save : text.create}</Button>
        </InnerFoot>
      </form>
    </Screen>
  );
}

type BodyPartsProps = {
  chosen: string | null | undefined;
  onChoose: (part: string | null) => void;
};

function BodyParts({ chosen, onChoose }: BodyPartsProps) {
  const text = useText();
  const language = useLanguage();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">
        {text.body_part} <span className="font-normal text-soft">({text.optional})</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {BODY_PARTS.map((part) => (
          <button
            key={part.id}
            type="button"
            aria-pressed={chosen === part.id}
            onClick={() => onChoose(chosen === part.id ? null : part.id)}
            className="min-h-12 rounded-full bg-raised px-4 font-medium outline outline-line -outline-offset-1 aria-pressed:bg-go aria-pressed:text-on-go"
          >
            {nameOf(part, language)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
