import type { SessionTotal } from '../api/types';
import type { Language } from './texts';

const LOCALES = { en: 'en-GB', ml: 'ml-IN' };
const made = new Map<string, Intl.DateTimeFormat>(); // making one is slow, using it is not

function format(language: Language, options: Intl.DateTimeFormatOptions, date: Date): string {
  const key = language + JSON.stringify(options);
  let formatter = made.get(key);
  if (!formatter) {
    // The dates here are the user's own already, written as if they were UTC.
    formatter = new Intl.DateTimeFormat(LOCALES[language], { ...options, timeZone: 'UTC' });
    made.set(key, formatter);
  }
  return formatter.format(date);
}

/** "2026-12-25" as "25 Dec". */
export function shortDay(date: string, language: Language): string {
  return format(language, { day: 'numeric', month: 'short' }, new Date(date));
}

/** "2026-12-25" as "Friday 25 December", with the year when it is not this one. */
export function longDay(date: string, language: Language): string {
  const year = date.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric';
  return format(language, { weekday: 'long', day: 'numeric', month: 'long', year }, new Date(date));
}

/** The time on the user's own clock when the session started. */
export function startTime(session: SessionTotal, language: Language): string {
  const local = Date.parse(session.started_at) + session.utc_offset_minutes * 60_000;
  return format(language, { hour: 'numeric', minute: '2-digit' }, new Date(local));
}

/** Today on this phone, as in Day.date. */
export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
