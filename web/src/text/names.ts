/**
 * What the app is called, in every language. This is the only place: the page, the phone's home screen
 * and all screens take it from here. The tables on the phone keep their first name, or people would lose
 * what is in them.
 */
export const APP = 'Physio Jessie';

/**
 * What has one name in every language. No language writes it in its own letters or words: people look
 * for the name that they know. A test compares all texts with the English ones.
 */
export const NAMES = [APP, 'Google', 'Vercel', 'Neon'];

/**
 * The company whose AI answers as Jessie. It has to be the one in the server's JESSIE_AI, because people
 * read here where their questions go.
 */
export const AI_COMPANY = 'Anthropic';

/** The words on Google's button, whatever the app speaks. */
export const WITH_GOOGLE = 'Continue with Google';

/**
 * What the coach is called, in the letters of each language. This is the only place: after a change here
 * run scripts/make-voice.py, which makes new sounds of the two sentences that have the name in them.
 */
export const COACH = { en: 'Jessie', ml: 'ജെസ്സി' };
