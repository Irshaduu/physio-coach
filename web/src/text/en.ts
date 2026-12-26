/** Every text on the screen, in English. ml.ts has the same keys, or the build fails. */
export const en = {
  tab_workouts: 'Workouts',
  tab_progress: 'Progress',
  tab_me: 'Me',

  title_workouts: 'My workouts',
  title_new: 'New workout',
  title_change: 'Change workout',
  title_ready: 'Ready workouts',
  title_coach: 'Workout',
  title_finished: 'Well done',
  title_progress: 'My progress',
  title_me: 'Me',
  title_save: 'Save my progress',
  title_sign_in: 'Sign in',
  title_demo: 'Demo',

  review_note: 'For review. Everything stays on this phone. Signing in does not work here.',

  problem_workout: (name: string) => `"${name}" could not be saved online.`,
  problem_photo: (name: string) => `The photo of "${name}" could not be saved online.`,
  problem_list: 'Your list could not be saved online.',
  problem_me: 'Your name and choices could not be saved online.',
  problem_session: 'One workout session could not be saved online.',
};
