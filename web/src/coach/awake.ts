let wanted = false;
let asking = false;
let lock: WakeLockSentinel | null = null;

/**
 * Keeps the screen on, where the phone can do that. The phone lets go of it by itself when the app
 * is not in front, so ask again when it comes back.
 */
export function keepAwake(on: boolean): void {
  wanted = on;
  if (!on) {
    void lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (asking || (lock && !lock.released) || !navigator.wakeLock) return;
  asking = true;
  navigator.wakeLock
    .request('screen')
    .then((given) => {
      lock = given;
      if (!wanted) keepAwake(false);
    })
    .catch(() => {}) // a low battery, for example
    .finally(() => {
      asking = false;
    });
}
