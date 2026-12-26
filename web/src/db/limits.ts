/** The same limits as on the server; a test compares them with server/openapi.json. */
export const LIMITS = {
  name: 80,
  description: 300,
  person: 60,
  reps: { min: 1, max: 50 },
  hold_seconds: { min: 1, max: 120 },
  rest_seconds: { min: 0, max: 120 },
};

/** The text without spaces around it, and never longer than allowed. Never cuts an emoji in two. */
export function tidy(text: string, longest: number): string {
  return text
    .trim()
    .slice(0, longest)
    .replace(/[\uD800-\uDBFF]$/, '');
}
