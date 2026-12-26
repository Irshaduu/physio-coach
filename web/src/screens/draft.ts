import type { WorkoutDraft } from '../db';

/**
 * What is typed in the form, for as long as this tab lives. Phones often close the browser while the
 * camera is open; without this the text would be gone.
 */
const place = (of: string) => `form:${of}`; // db/store.ts empties these with the phone

export function keptDraft(of: string): WorkoutDraft | null {
  try {
    return JSON.parse(sessionStorage.getItem(place(of)) ?? 'null');
  } catch {
    return null;
  }
}

export function keepDraft(of: string, draft: WorkoutDraft): void {
  try {
    sessionStorage.setItem(place(of), JSON.stringify(draft));
  } catch {
    // A full or closed storage must not stop anybody from typing.
  }
}

export function forgetDraft(of: string): void {
  try {
    sessionStorage.removeItem(place(of));
  } catch {
    // Then nothing was kept either.
  }
}
