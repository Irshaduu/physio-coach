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
      'No email, no phone number, no place. There are no ads and there is no tracking. Nothing is sold or given to anybody else.',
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
      'Our server counts how often somebody tries to sign in, or starts anew, from one internet address. It forgets that soon after.',
    ],
    [
      'How to delete everything',
      'With one button, at the bottom of "Me". Then everything is gone, on this phone and on our server, and cannot be brought back. Without an account, we also delete what is on our server when you have not opened the app for a year.',
    ],
    [
      'Questions',
      'You can ask us on GitHub. Everybody can read what is written there, so please write nothing about your health.',
    ],
  ],
  ask: 'Ask a question',
};
