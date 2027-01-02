import { useEffect, useState } from 'react';
import { dismissProblem, type SendingProblem, useSending } from '../db';
import { type Texts, useText } from '../text';
import { Button } from '../ui/button';
import { Words } from '../ui/words';
import { updateNow, useUpdateWaiting } from '../update';

const LONG = 2000;

/** Only what the user should know: a new version, and changes that are not online. */
export function MeNews() {
  const text = useText();
  const update = useUpdateWaiting();
  const { waiting, problems } = useSending();
  const stuck = useLasting(waiting > 0);
  if (!update && !stuck && !problems.length) return null;
  return (
    <div className="grid grid-cols-1 gap-2.5">
      {update && (
        <div className="surface grid grid-cols-1 gap-3 p-5">
          <div>
            <p className="font-medium">{text.update_ready}</p>
            <p className="text-soft">{text.update_itself}</p>
          </div>
          <Button look="second" onClick={updateNow}>
            {text.update_now}
          </Button>
        </div>
      )}
      {problems.map((problem) => (
        <div
          key={problem.id}
          className="flex items-center justify-between gap-3 rounded-card border border-coral py-1 pr-1 pl-4"
        >
          <p className="min-w-0 py-2 wrap-anywhere">{refused(problem, text)}</p>
          <button
            type="button"
            onClick={() => void dismissProblem(problem.id)}
            className="min-h-12 min-w-12 flex-none px-3 font-medium text-green"
          >
            <Words>{text.close}</Words>
          </button>
        </div>
      ))}
      {stuck && <p className="surface p-5 text-soft">{text.waiting(waiting)}</p>}
    </div>
  );
}

function refused({ kind, name }: SendingProblem, text: Texts): string {
  if (kind.startsWith('workout')) return text.problem_workout(name);
  if (kind.startsWith('photo')) return text.problem_photo(name);
  if (kind === 'list') return text.problem_list;
  return kind === 'me' ? text.problem_me : text.problem_session;
}

/** With internet a change waits only for a moment. That is no news. */
function useLasting(on: boolean): boolean {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setLasting(true), LONG);
    return () => {
      clearTimeout(timer);
      setLasting(false);
    };
  }, [on]);
  return lasting;
}
