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

  // Used in several places
  back: 'Back',
  cancel: 'Cancel',
  change: 'Change',
  close: 'OK',
  language: 'Language',
  optional: 'optional',
  undo: 'Undo',
  deleted: (name: string) => `"${name}" is off your list`,
  less: (what: string) => `${what}: less`,
  more: (what: string) => `${what}: more`,
  to_workouts: 'Go to my workouts',

  // First time
  first_title: 'It counts out loud. You just move.',
  first_step_1: 'Add a workout',
  first_step_1_more: 'For any body part',
  first_step_2: 'Press Start',
  first_step_2_more: 'Then put the phone down',
  first_step_3: 'See your progress',
  first_step_3_more: 'Every day',
  first_create: 'Create my first workout',
  first_ready: 'Use the ready knee plan',
  have_account: 'I have an account',

  // Workouts
  start: 'Start',
  start_again: 'Start again',
  continue: 'Continue',
  done_of: (done: number, target: number) => `${done} of ${target}`,
  list_length: (count: number, minutes: number) =>
    `${count} ${count === 1 ? 'workout' : 'workouts'}${minutes ? `, about ${minutes} min` : ''}`,
  numbers: (reps: number, hold: number) =>
    `${reps} ${reps === 1 ? 'time' : 'times'}, hold ${hold} s`,
  numbers_rest: (rest: number) => `rest ${rest} s`,
  add_workout: 'Add a workout',
  change_order: 'Change order',
  order_done: 'Done',
  move_up: (name: string) => `${name}: up`,
  move_down: (name: string) => `${name}: down`,

  // Ready workouts
  ready_intro: 'For the knee. Tap Add, and it is in your list.',
  add: 'Add',
  added: 'Added',
  add_name: (name: string) => `Add ${name}`,
  add_all: (count: number) => (count === 1 ? 'Add it' : `Add all ${count}`),
  ready_none: 'All ready workouts are in your list already.',

  // New and change
  name: 'Name',
  name_example: 'Wrist curl',
  name_missing: 'Give it a name first.',
  how: 'How to do it',
  how_example: 'Rest your arm on a table. Lift your hand slowly.',
  photo: 'Photo',
  photo_mine: 'My photo',
  take_photo: 'Take photo',
  choose_photo: 'Choose photo',
  remove_photo: 'Remove photo',
  photo_busy: 'Getting the photo ready',
  photo_failed: 'This photo cannot be used. Please try another one. Your text is still here.',
  save_failed:
    'It could not be saved on this phone. The phone may be full. Your text is still here.',
  change_numbers: 'Change the numbers',
  reps: 'Times',
  hold_seconds: 'Hold, seconds',
  rest_seconds: 'Rest, seconds',
  or_ready: 'Or choose a ready workout',
  create: 'Create',
  save: 'Save',
  delete_workout: 'Delete this workout',
  take_off_list: 'Take off my list',
  not_in_list: 'This workout is not in your list any more.',

  // Coach
  workout_of: (number: number, count: number) => `Workout ${number} of ${count}`,
  times_of: (done: number, count: number) => `${done} of ${count} times`,
  minutes_left: (minutes: number) => `About ${minutes} min left`,
  get_ready: 'Get ready',
  hold: 'Hold',
  relax: 'Relax',
  rest: 'Rest',
  next_workout: (name: string) => `Next: ${name}`,
  paused: 'Paused',
  paused_away: 'Paused while you were away',
  pause: 'Pause',
  skip: 'Skip',
  go_back: 'Undo skip',
  stop: 'Stop',
  stop_title: 'Stop this session?',
  stop_more: 'What you did so far is saved.',
  end_and_save: 'End and save',
  no_run: 'No workout is running.',

  // Finished
  finished_all: 'All done. Well done!',
  finished_some: 'Good work',
  finished_none: 'Stopped',
  finished_part: (percent: number) => `You did ${percent}% of your list.`,
  finished_nothing: 'You stopped before the first hold was finished. There is nothing to save.',
  done: 'Done',

  // Home screen
  home_screen: 'Put the app on my home screen',
  home_screen_iphone: 'Put the app on your home screen',
  home_screen_iphone_how:
    'In Safari, tap Share, then "Add to Home Screen". Open the app there and sign in once.',

  // Progress
  today: 'Today',
  sessions_today: (done: number, goal: number) =>
    `${done} of ${goal} ${goal === 1 ? 'session' : 'sessions'} done`,
  nothing_today: 'No session yet today',
  at_night: 'Your session is saved. Between midnight and 4 it does not count for the day.',
  goal_1: 'Your goal is one session a day.',
  goal_2: 'Your goal is two sessions a day, at two of these times: morning, afternoon, evening.',
  goal_3: 'Your goal is three sessions a day: morning, afternoon and evening.',
  today_score: (percent: number) => `Today: ${percent}%`,
  no_history: 'After your first session you see here how it goes, day by day.',
  chart_title: 'Day by day',
  chart_range: 'Show',
  last_30: 'Last 30 days',
  all_days: 'All days',
  chart_words: (count: number, from: string, first: number, to: string, last: number) =>
    count === 1
      ? `Score on ${from}: ${first}%`
      : `Scores of ${count} days, from ${first}% on ${from} to ${last}% on ${to}`,
  active_days: 'Active days',
  average: 'Average',
  good_days: 'Good days',
  good_day: 'A good day is 70% or more. It is bright green.',
  history: 'History',
  session_line: (time: string, done: number, target: number) =>
    `${time}: ${done} of ${target} times`,
  show_more: 'Show older days',

  // Me
  update_ready: 'A new version is ready.',
  update_now: 'Update now',
  waiting: (count: number) =>
    `${count} ${count === 1 ? 'change is' : 'changes are'} on this phone only. They go online by themselves when there is internet.`,
  keep_safe: 'Keep your progress safe',
  keep_safe_more: 'Then it is there on any phone.',
  my_name: 'My name',
  my_name_more: 'The voice says it at the start and at the end.',
  voice: 'Voice',
  voice_best: 'The best one',
  speed: 'Speed of the voice',
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
  sessions_a_day: 'Sessions a day',
  about: 'About and privacy',
  about_safety:
    'Stop if you feel sharp pain. This app does not replace a doctor or physiotherapist.',
  about_private:
    'We ask for no email, no phone number and no real name. Only you can see your photos and your progress. Nothing is sold and there are no ads.',
  about_voice:
    'If you use Malayalam, your name and the texts of your workouts are sent to Google’s voice service, which makes the sound.',
  about_delete: 'You can delete everything at any time, at the bottom of this screen.',
  account: 'Account',
  signed_in_as: (name: string) => `Signed in as ${name}`,
  signed_in_google: 'Signed in with Google',
  add_google: 'Add Google',
  add_google_more: 'Then you can sign in even if you forget your password.',
  sign_out: 'Sign out',
  sign_out_title: 'Sign out anyway?',
  sign_out_more:
    'Some of your changes could not be saved online. If you sign out now, they are lost.',
  sign_out_anyway: 'Sign out anyway',
  delete_everything: 'Delete everything',
  delete_everything_title: 'Delete everything?',
  delete_everything_more:
    'All workouts, photos and progress are deleted for ever. This cannot be undone.',
  delete_account: 'Delete my account',
  delete_account_title: 'Delete your account?',
  delete_account_more:
    'Your account and all workouts, photos and progress are deleted for ever. This cannot be undone.',
  keep: 'Keep it',
  yes_delete: 'Yes, delete',
  is_demo: 'This is the demo, with sample progress.',
  leave_demo: 'Leave the demo',

  // Save my progress, Sign in
  save_intro: 'Your workouts and your progress stay as they are, and you get them on any phone.',
  google_safe: 'With Google you cannot forget it.',
  or_password: 'Or choose a username and password',
  or_sign_in: 'Or with your username and password',
  username: 'Username',
  password: 'Password',
  password_rule: 'At least 8 characters. Write it down: we have no email to send you a new one.',
  show_password: 'Show password',
  saved_title: 'Your progress is safe',
  saved_more: 'You can sign in on any phone now.',
  please_wait: 'One moment',
  others_title: 'Changes of another person',
  others_more:
    'This phone still has changes of another account that are not online yet. If you continue, they are lost.',
  drop_and_go_on: 'Continue, drop them',
  no_server: 'This does not work in the review version.',

  error_no_internet: 'There is no internet, or our server does not answer. Please try again.',
  error_not_sent:
    'Some of your changes are not online yet. Please try again when the internet is better.',
  error_wrong_sign_in: 'The username or the password is wrong. Please check both.',
  error_username_taken: 'This username is taken. Please choose another one.',
  error_username: 'The username needs 3 to 30 letters or numbers.',
  error_weak_password:
    'Many people use this password. Please choose another one, at least 8 characters.',
  password_short: 'This password is too easy. Use at least 8 characters, not only numbers.',
  error_google_refused: 'Google did not confirm it. Please try again.',
  error_other_google:
    'This Google account cannot be added. It belongs to another account, or yours has one already.',
  error_too_many: 'Too many tries. Please wait a few minutes.',
  error_other: 'That did not work. Please try again.',
  username_missing: 'Type your username.',
  password_missing: 'Type your password.',

  // Demo
  demo_busy: 'Opening the demo',
  demo_not_empty: 'This phone is in use already, so the demo was not opened. Nothing was changed.',
  try_again: 'Try again',
};
