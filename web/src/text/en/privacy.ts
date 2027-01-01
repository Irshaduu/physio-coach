import { AI_COMPANY, COACH } from '../names';
import type { Privacy } from '../types';

/**
 * Everything here has to be true: when the app or the server changes, this changes with it, in every
 * language. It is short on purpose: only what somebody needs to know to decide.
 */
export const privacy: Privacy = {
  parts: [
    [
      'What we keep',
      'Your plan, your sessions, your own exercises with their photos, and your settings. They are on this phone and on our server in Singapore. In the app only you can see them.',
    ],
    [
      `When you ask ${COACH.en}`,
      `Before your OK, nothing that you ask leaves your phone. After it, your question, plan and progress go to the AI of the company ${AI_COMPANY}, but not your name. It is normally deleted there within 30 days, and no AI learns from it. We do not keep it. The AI is for adults.`,
      'ai',
    ],
    [
      'What we do not do',
      'No ads, no tracking, and nothing is sold. We ask for no email, no phone number and no place. Photos lose their place and time before they leave your phone. Only against robots, our server counts for a day how often an internet address asks.',
    ],
    [
      'When you sign in',
      'From Google we keep your first name and the number of your account, nothing else. Nobody can read your password, not even us.',
    ],
    [
      'How to delete everything',
      'With one button, at the bottom of "Me": on this phone and on our server. Without an account, we also delete it when you have not opened the app for a year.',
    ],
  ],
};
