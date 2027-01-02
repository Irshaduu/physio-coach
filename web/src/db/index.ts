/**
 * All that screens, coach and voice need from the phone's tables. Saving always works at once,
 * without internet. The names here are a contract: change them only together with everybody who
 * uses them.
 */

export { STARTING_NUMBERS } from '../library';
export { forgetDraft, keepDraft, readDraft } from './draft';
export { READY, staticAddress } from './library';
export { LIMITS } from './limits';
export {
  dismissProblem,
  goOnAsGuest,
  openPhone,
  saveMe,
  saveSettings,
  saveWantsAi,
} from './me';
export {
  countSessions,
  forgetWithOthers,
  readList,
  readMe,
  readSettings,
  type SendingProblem,
  useHasSessions,
  useIsNew,
  useList,
  useMe,
  useNeedsSignIn,
  useSending,
  useSessions,
  useSettings,
  useUndo,
  useWantsAi,
  useWorkout,
  watchMe,
} from './read';
export { onForget, onLost, useNotSaved } from './schema';
export {
  askJessie,
  deleteAccount,
  isServerThere,
  leaveDemo,
  saveProgress,
  signIn,
  signOut,
  startDemo,
  withGoogle,
} from './server';
export { endRun, loadRun, readPhoneId, saveRun, saveSession } from './sessions';
export { startSync } from './sync';
export type { DraftPhoto, ListEntry, Outcome, PastSession, WorkoutDraft } from './types';
export { addReady, deleteWorkout, moveWorkout, saveWorkout, undoDelete } from './workouts';
