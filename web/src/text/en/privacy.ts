import { AI_COMPANY, COACH } from '../names';
import type { Privacy } from '../types';

/** Everything here has to be true: when the app or the server changes, this changes with it, in every language. */
export const privacy: Privacy = {
  parts: [
    [
      'What we keep',
      'What you type and do in the app: your plan, your own exercises with their photos, your sessions, your language, your daily goal, and your name if you give one. All of it is on this phone and, as soon as there is internet, on our server. With an account you have it on any phone.',
    ],
    [
      'Where it is kept',
      'Our server runs at Vercel, and what it stores is kept at Neon. These are two companies that rent out computers. Ours are in Singapore.',
    ],
    [
      'What we do not ask for',
      'No email, no phone number, no place. There are no ads and there is no tracking. Nothing is sold. Only what you ask the AI goes to another company, as it says below.',
    ],
    [
      `What you ask ${COACH.en}`,
      `When you tap a question, nothing leaves your phone. When you type one, an AI of the company ${AI_COMPANY} can answer, but only after your OK. Then your question, those before it in the same talk, your plan with the names of your own exercises, and the numbers of your sessions go to our server, and from there through Vercel to ${AI_COMPANY}, or to another large company that runs the same AI. Your name does not go along, so please do not type it either. All of them have promised to keep nothing of it and to train no AI with it. We do not keep it either, we only count the questions. The AI is for adults.`,
      'ai',
    ],
    [
      'Who can see it',
      'The app shows your photos and your progress only to you. The place and the time are taken out of a photo before it leaves your phone.',
    ],
    ['With a username', 'We store your password in a way that nobody can read, not even us.'],
    [
      'With Google',
      'Google sends us your name and your picture. We keep only your first name, to greet you, and the number of your Google account, to know you again. We do not ask for your email.',
    ],
    [
      'Against robots',
      'Our server counts how often somebody tries to sign in, starts anew, or asks the AI, from one internet address. It forgets that soon after.',
    ],
    [
      'How to delete everything',
      'With one button, at the bottom of "Me". Then everything is gone, on this phone and on our server, and cannot be brought back. Without an account, we also delete what is on our server when you have not opened the app for a year.',
    ],
  ],
};
