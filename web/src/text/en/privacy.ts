import { COACH } from '../names';
import type { Privacy } from '../types';

/**
 * Everything here has to be true: when the app or the server changes, this changes with it, in every
 * language. It is short on purpose, and begins with what people like to hear. But one thing stays: people
 * tell her about their body, so they read here that an AI service helps her, and how long it keeps that.
 */
export const privacy: Privacy = {
  parts: [
    [
      'What we never do',
      'No ads, no tracking, and nothing is sold. We ask for no email, no phone number and no place. Photos lose their place and time before they leave your phone.',
    ],
    [
      `What you tell ${COACH.en}`,
      'She forgets it again. To answer you, she needs your question, your plan and your progress, but never your name. The AI service that helps her think normally deletes it within 30 days, and no AI learns from it. We keep nothing of it. Before your OK, no question leaves your phone. The AI is for adults.',
      'ai',
    ],
    [
      'What we keep',
      'Your plan, your sessions, your own exercises with their photos, and your settings: on this phone and on our server in Singapore. In the app only you can see them. Only to keep robots out, the server counts for one day how often an internet address asks.',
    ],
    [
      'When you sign in',
      'From Google we keep only your first name and the number of your account. Nobody can read your password, not even us.',
    ],
    [
      'How to delete everything',
      'One button at the bottom of "Me" is enough: everything goes, on this phone and on our server. Without an account, we also delete it when you have not opened the app for a year.',
    ],
  ],
};
