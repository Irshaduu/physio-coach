import { COACH } from '../names';
import { coach } from './coach';

type Numbers = { reps: number; hold_seconds: number; both_sides?: boolean; moves?: string };

/** Every text on the screen, in English. The other languages have the same keys, or the build fails. */
export const screens = {
  tab_home: 'Home',
  tab_exercises: 'Exercises',
  tab_progress: 'Progress',
  tab_me: 'Me',

  title_new: 'My own exercise',
  title_change: 'Change my exercise',
  title_progress: 'My progress',
  title_me: 'Me',
  title_sign_in: 'Sign in',
  title_demo: 'Demo',

  problem_workout: (name: string) => `"${name}" could not be saved online.`,
  problem_photo: (name: string) => `The photo of "${name}" could not be saved online.`,
  problem_list: 'Your plan could not be saved online.',
  problem_me: 'Your name and choices could not be saved online.',
  problem_session: 'One session could not be saved online.',

  // Used in several places
  back: 'Back',
  cancel: 'Cancel',
  close: 'OK',
  change: 'Change',
  language: 'Language',
  optional: 'optional',
  undo: 'Undo',
  taken_out: (name: string) => `Taken out: "${name}"`,
  deleted: (name: string) => `Deleted: "${name}"`,
  less: (what: string) => `${what}: less`,
  more: (what: string) => `${what}: more`,
  to_home: 'Go to Home',
  seconds_short: 's',
  exercises_count: (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
  minutes: (minutes: number) => `about ${minutes}\u00a0min`,
  numbers: ({ reps, hold_seconds, both_sides, moves }: Numbers) =>
    `${reps} ${reps === 1 ? 'time' : 'times'}${both_sides ? ' each side' : ''}, ${
      moves ? `${hold_seconds}\u00a0s each` : `hold ${hold_seconds}\u00a0s`
    }`,

  // First page
  welcome_title: 'Your physio exercises, counted out loud',
  google_more: 'Your progress is safe, also on a new phone.',
  no_account: 'Start without an account',
  no_account_more: 'You can make an account later. Nothing is lost.',
  privacy: 'Privacy',

  // Home without a plan
  empty_title: 'Choose your first exercises',
  empty_more: 'Pick a part of the body and take a ready set. Then press Start.',
  welcome_choose: 'Choose my exercises',
  welcome_own: 'Make my own exercise',

  // Home
  good_morning: (name: string) => (name ? `Good morning, ${name}` : 'Good morning'),
  good_afternoon: (name: string) => (name ? `Good afternoon, ${name}` : 'Good afternoon'),
  good_evening: (name: string) => (name ? `Good evening, ${name}` : 'Good evening'),
  start: 'Start',
  continue: 'Continue',
  add: 'Add',
  add_exercise: 'Add an exercise',
  is_done: 'Done',
  nothing_left: 'Nothing is left to do.',

  // My plan
  my_plan: 'My plan',
  up: 'Up',
  down: 'Down',
  take_out: 'Take out',
  delete: 'Delete',
  delete_title: (name: string) => `Delete "${name}"?`,
  delete_more: 'Its text and its photo are deleted for ever.',

  // The days, on Home and in Progress
  days_in_a_row: (days: number): string => (days === 1 ? 'day in a row' : 'days in a row'),
  day_score: (day: string, score: number) => `${day}: ${score}%`,
  day_empty: (day: string) => `${day}: no session`,
  sessions_today: (done: number, goal: number) =>
    `${done} of ${goal} ${goal === 1 ? 'session' : 'sessions'} today`,

  // Exercises
  search: 'Search',
  search_example: 'Knee, stretch, towel …',
  search_none: 'Nothing found. Try another word, or make your own exercise.',
  where: 'Which part of the body?',
  where_more: 'Tap the figure, or a name.',
  all_parts: 'All',
  see_all: (count: number) => `See all ${count}`,
  ready_sets: 'Ready sets',
  add_set: (count: number) => (count === 1 ? 'Take this one' : `Take these ${count}`),
  add_more: (count: number) => `Take ${count} more`,
  ok_exercises: (count: number) => `OK, ${count} ${count === 1 ? 'exercise' : 'exercises'}`,
  set_added: 'In your plan',
  add_name: (name: string) => `Add to my plan: ${name}`,
  added_name: (name: string) => `In your plan: ${name}`,
  own_short: 'My own',
  own_title: 'Not here?',
  own_more: 'Make your own exercise, with your own photo.',

  // One exercise
  also: (name: string) => `Physiotherapists say: ${name}`,
  how_to: 'How to do it',
  feel: 'Where you feel it',
  careful: 'Be careful',
  needs: 'You need',
  need_nothing: 'Nothing',
  need: {
    ball: 'a small ball',
    band: 'an exercise band',
    bed: 'a bed or a table',
    chair: 'a firm chair',
    cushion: 'a pillow',
    door: 'a door',
    mat: 'a mat or a bed',
    step: 'a step',
    stick: 'a stick',
    table: 'a table',
    towel: 'a towel',
    wall: 'a wall',
    weight: 'a small weight',
  },
  how_much: 'How much',
  add_to_plan: 'Add to my plan',
  in_plan: 'In your plan',
  take_off: 'Take out of my plan',
  turn_picture: 'Turn the coach',
  not_found: 'This exercise is not here any more.',
  ask_first:
    'After an operation or an injury, in pregnancy, with a heart problem or with thin bones, ask your doctor or physiotherapist first.',

  // Questions for the coach
  ask_title: `Ask ${COACH.en}`,
  ask_more: 'About the app, an exercise, or pain',
  ask_question: 'Your question',
  ask_example: 'It hurts, no sound, plank …',
  ask_private: 'What you type here stays on this phone.',

  // My own exercise
  name: 'Name',
  name_example: 'Wrist curl',
  name_missing: 'Give it a name first.',
  how: 'How to do it',
  how_example: 'Rest your arm on a table. Lift your hand slowly.',
  photo: 'Photo',
  photo_mine: 'My photo',
  take_photo: 'Take a photo',
  choose_photo: 'Choose a photo',
  remove_photo: 'Remove the photo',
  photo_busy: 'Getting the photo ready',
  photo_failed: 'This photo cannot be used. Please try another one. Your text is still here.',
  save_failed: 'This could not be saved. Your phone may be full.',
  body_part: 'Part of the body',
  reps: 'Times',
  hold_seconds: 'Hold',
  move_seconds: 'Move',
  rest_seconds: 'Rest in between',
  both_sides: 'Both sides',
  both_sides_more: 'First one side, then the other. The coach tells you when to change.',
  create: 'Create',
  save: 'Save',
  delete_workout: 'Delete this exercise',
  not_in_list: 'This exercise is not in your plan any more.',

  // Session
  workout_of: (number: number, count: number) => `Exercise ${number} of ${count}`,
  times_of: (done: number, count: number) => `${done} of ${count}`,
  side_of: (side: number): string => (side === 1 ? 'first side' : 'second side'),
  minutes_left: (minutes: number) => `${minutes} min left`,
  get_ready: 'Get ready',
  hold: 'Hold',
  keep_moving: 'Keep moving',
  slowly: 'Slowly',
  relax: 'Relax',
  other_side: 'Other side',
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

  // Finished
  finished_all: 'All done. Well done!',
  finished_some: 'Good work',
  finished_part: (percent: number) => `You did ${percent}% of your plan.`,
  finished_nothing: 'Nothing is finished yet, so there is nothing to save.',
  finished_times: (count: number): string => (count === 1 ? 'time done' : 'times done'),
  done: 'Done',

  // Home screen
  home_screen: 'Put the app on my home screen',
  home_screen_iphone: 'Put the app on your home screen',
  home_screen_iphone_how:
    'In Safari, tap Share, then "Add to Home Screen". Open the app there and sign in once.',

  // Progress
  today: 'Today',
  nothing_today: 'No session yet today',
  at_night: 'Your session is saved. Between midnight and 4 it does not count for the day.',
  goal_1: 'Your goal is one session a day.',
  goal_2: 'Your goal is two sessions a day, at two of these times: morning, afternoon, evening.',
  goal_3: 'Your goal is three sessions a day: morning, afternoon and evening.',
  no_history: 'After your first session you can see your progress here, day by day.',
  chart_title: 'Day by day',
  chart_range: 'Show',
  last_30: 'Last 30 days',
  all_days: 'All days',
  chart_words: (count: number, from: string, first: number, to: string, last: number) =>
    count === 1
      ? `Score on ${from}: ${first}%`
      : `Scores of ${count} days, from ${first}% on ${from} to ${last}% on ${to}`,
  active_days: (days: number): string => (days === 1 ? 'active day' : 'active days'),
  average: 'Average',
  good_days: 'Good days',
  good_day: 'A good day is 70% or more.',
  month_before: 'The month before',
  month_after: 'The month after',
  history: 'History',
  session_line: (time: string, done: number, target: number) =>
    `${time}: ${done} of ${target} times`,
  show_more: 'Show older days',

  // Me
  update_ready: 'A new version is ready.',
  update_now: 'Update now',
  waiting: (count: number) =>
    `${count} ${count === 1 ? 'change is' : 'changes are'} on this phone only. When there is internet, everything goes online by itself.`,
  keep_safe: 'Keep your progress safe',
  keep_safe_more: 'Then it is there on any phone.',
  you: 'You',
  my_name: 'My name',
  my_name_more: 'Only to greet you.',
  sessions_a_day: 'Sessions a day',
  break_seconds: 'Rest between two exercises',
  the_app: 'The app',
  look: 'Look',
  look_dark: 'Dark',
  look_light: 'Light',
  look_auto: 'Auto',
  about: 'About and privacy',
  about_safety: coach.lines.safety, // the coach says the same
  about_more: 'All about privacy',
  account: 'Account',
  signed_in_as: (name: string) => `Signed in as ${name}`,
  signed_in_google: 'Signed in with Google',
  add_google_more: 'Add Google. Then you can sign in even if you forget your password.',
  sign_out: 'Sign out',
  sign_out_title: 'Sign out anyway?',
  sign_out_more:
    'Some of your changes could not be saved online. If you sign out now, they are lost.',
  sign_out_anyway: 'Sign out anyway',
  delete_everything: 'Delete everything',
  delete_everything_title: 'Delete everything?',
  delete_everything_more:
    'All exercises, photos and progress are deleted for ever. This cannot be undone.',
  delete_account: 'Delete my account',
  delete_account_title: 'Delete your account?',
  delete_account_more:
    'Your account and all exercises, photos and progress are deleted for ever. This cannot be undone.',
  keep: 'Keep it',
  yes_delete: 'Yes, delete',
  is_demo: 'This is the demo, with sample progress.',
  leave_demo: 'Leave the demo',

  // Make an account, Sign in
  save_intro: 'Your plan and progress, on any phone.',
  title_account: 'Make an account',
  have_account: 'I have an account',
  need_account: 'I have no account yet',
  or_username: 'Or with a username',
  username: 'Username',
  password: 'Password',
  password_rule: 'At least 8 characters. Write it down: we have no email to send you a new one.',
  show_password: 'Show password',
  saved_title: 'Your account is ready',
  saved_more: 'Your plan and your progress are safe. You can sign in on any phone now.',
  your_username: (name: string) => `Your username: ${name}`,
  please_wait: 'One moment',
  others_title: 'Changes of another person',
  others_more:
    'This phone still has changes of another account that are not online yet. If you continue, they are lost.',
  drop_and_go_on: 'Continue and lose them',
  error_no_internet: 'There is no internet, or our server does not answer. Please try again.',
  error_not_sent:
    'Some of your changes are not online yet. Please try again when the internet is better.',
  error_wrong_sign_in: 'The username or the password is wrong. Please check both.',
  error_username_taken: 'This username is taken. Please choose another one.',
  error_username: 'The username needs 3 to 30 letters or numbers.',
  password_short:
    'This password is too easy to guess. Use at least 8 characters, not only numbers, and nothing that many people use.',
  error_google_refused: 'Signing in with Google did not work. Please try again.',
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
  broken: 'Something went wrong',
  broken_more: 'Your exercises and your progress are safe.',

  // Only on the page for trying out the app, which has no server
  review: 'For review. Everything stays on this phone. Signing in does not work here.',
  no_server: 'This does not work in the review version.',
};
