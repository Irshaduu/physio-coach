/**
 * All that screens, coach and voice need from the phone's tables. Saving always works at once,
 * without internet. The names here are a contract: change them only together with everybody who
 * uses them.
 */

export { STARTING_NUMBERS } from '../library';
export { forgetDraft, keepDraft, readDraft } from './draft';
export { READY, staticAddress } from './library';
export { LIMITS } from './limits';
export { dismissProblem, openPhone, saveMe, saveSettings } from './me';
export {
  hasSessions,
  readList,
  readMe,
  readSettings,
  useFinishedOnce,
  useHasSessions,
  useList,
  useMe,
  useNeedsSignIn,
  useReady,
  useSending,
  useSessions,
  useSettings,
  useUndo,
  useWorkout,
} from './read';
export { type ClipPart, useNotSaved } from './schema';
export {
  deleteAccount,
  leaveDemo,
  saveProgress,
  signIn,
  signOut,
  startDemo,
  withGoogle,
} from './server';
export { endRun, loadRun, readClip, readPhoneId, saveRun, saveSession } from './sessions';
export { startSync } from './sync';
export type { DraftPhoto, ListEntry, Outcome, WorkoutDraft } from './types';
export { addReady, deleteWorkout, moveWorkout, saveWorkout, undoDelete } from './workouts';
