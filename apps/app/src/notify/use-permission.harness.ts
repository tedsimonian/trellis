import type { PermissionState } from './asking';

/**
 * What the platform says about being allowed to reach this phone, answered
 * locally so the harness can photograph both of its states.
 *
 * `metro.config.js` resolves this file in place of `use-permission.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **This one does not delegate, and it cannot.** The real read is
 * `Notifications.getPermissionsAsync()`, which a browser answers with anything
 * but granted, so every picture of the You tab and of the screen behind its
 * daily-message row would draw the refused state. That is one of the three
 * states rather than the resting one, and the app has no way to reach the other
 * two in a browser at all.
 *
 * What it does not stand in for is any drawing. The row, the card, the outlined
 * control and every sentence in the picture are the real ones.
 */

/**
 * Where the harness names which state it wants. Device storage, as the others
 * are.
 *
 * Its own key rather than the reach one, because the two are independent: the
 * card draws the refused state over each of the two stored answers, so a surface
 * says what the account holds and what the phone allows separately.
 */
export const HARNESS_NOTIFICATIONS_KEY = 'trellis.harness.notifications.v1';

/** The one state that key takes. Anything else is a phone that lets messages through. */
const REFUSED = 'off';

/**
 * What this run stands in for.
 *
 * Read at module load, because the row is drawn on the first frame the You tab
 * paints and an asynchronous read would draw the group without it first.
 */
const ASKED: PermissionState = (() => {
  try {
    return globalThis.localStorage.getItem(HARNESS_NOTIFICATIONS_KEY) === REFUSED
      ? 'denied'
      : 'granted';
  } catch {
    return 'granted';
  }
})();

/**
 * Asks the platform again now, which here is nothing: the answer cannot change
 * inside one run.
 */
export function refreshNotificationPermission(): void {
  // Nothing to ask. The state is fixed for the life of the bundle.
}

/**
 * What the platform says about being allowed to reach this phone.
 *
 * @returns Whichever of the two states the harness asked for.
 */
export function useNotificationPermission(): PermissionState {
  return ASKED;
}
