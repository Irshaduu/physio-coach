import { useEffect, useState } from 'react';
import { dismissProblem, useSending } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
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
        <div className="grid grid-cols-1 gap-3 rounded-card bg-card p-4">
          <p className="font-semibold">{text.update_ready}</p>
          <Button look="second" onClick={updateNow}>
            {text.update_now}
          </Button>
        </div>
      )}
      {problems.map((problem) => (
        <div
          key={problem.id}
          className="flex items-center justify-between gap-3 rounded-card border border-red py-1 pr-1 pl-4"
        >
          <p className="min-w-0 py-2 wrap-anywhere">{problem.text}</p>
          <button
            type="button"
            onClick={() => void dismissProblem(problem.id)}
            className="min-h-12 min-w-12 flex-none px-3 font-semibold underline underline-offset-4"
          >
            {text.close}
          </button>
        </div>
      ))}
      {stuck && <p className="rounded-card bg-card p-4 text-soft">{text.waiting(waiting)}</p>}
    </div>
  );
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
