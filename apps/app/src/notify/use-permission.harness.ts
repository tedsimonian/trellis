import { Platform, type PlatformOSType } from 'react-native';

import type { PermissionState } from './asking';
import { useNotificationPermission as realUseNotificationPermission } from './use-permission.ts';

/**
 * What the platform says about being allowed to reach this phone, answered
 * locally where nothing can be asked.
 *
 * `metro.config.js` resolves this file in place of `use-permission.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **In a browser it cannot delegate.** The real read is
 * `Notifications.getPermissionsAsync()`, which a browser answers with anything
 * but granted, so every web picture of the You tab and of the screen behind its
 * daily-message row would draw the refused state. That is one of the three
 * states rather than the resting one, and the app has no way to reach the other
 * two in a browser at all.
 *
 * **On a phone it delegates, and it did not until 19 August 2026.** The `catch`
 * around the storage read answered `granted` rather than falling through, and
 * Hermes has no `globalThis.localStorage`, so every device picture said the
 * phone let messages through whatever the phone had actually been asked. A
 * handset answers this question truthfully, and a stand-in that overwrites a
 * true answer makes a device picture less true rather than more.
 *
 * **The flag still names a state on either platform.** It is what a surface asks
 * for, and a named state is as true of a phone as of a browser; what the
 * platform decides is only what happens where nothing was named.
 *
 * What it does not stand in for is any drawing. The row, the card, the outlined
 * control and every sentence in the picture are the real ones.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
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

/** The resting state, which is what a browser draws where nothing is named. */
const BROWSER_ANSWER: PermissionState = 'granted';

/**
 * What the harness stands in for, given the platform and what a surface named.
 *
 * @param os - The platform the app is running on.
 * @param named - Whatever the harness wrote, or null where it wrote nothing.
 * @returns The state to answer with, or null to ask the platform.
 */
export function permissionAsked(os: PlatformOSType, named: string | null): PermissionState | null {
  if (named === REFUSED) return 'denied';
  return os === 'web' ? BROWSER_ANSWER : null;
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, because the row is drawn on the first
 * frame the You tab paints and an asynchronous read would draw the group without
 * it first. On a phone the store is the one `harness-device-storage.harness.ts`
 * put there.
 *
 * @returns The mark, or null.
 */
function markRead(): string | null {
  try {
    return globalThis.localStorage.getItem(HARNESS_NOTIFICATIONS_KEY);
  } catch {
    return null;
  }
}

/**
 * What this run stands in for.
 *
 * Read at module load, because the flag is written before the bundle loads and
 * nothing clears it while the app runs.
 */
const ASKED: PermissionState | null = permissionAsked(Platform.OS, markRead());

export { refreshNotificationPermission } from './use-permission.ts';

/**
 * What the platform says about being allowed to reach this phone.
 *
 * The real watch is subscribed to either way, so no rule about hooks is bent
 * here: what the flag changes is the answer and never the call.
 *
 * @returns Whichever state the harness stands in for, or the platform's own.
 */
export function useNotificationPermission(): PermissionState {
  const real = realUseNotificationPermission();
  return ASKED ?? real;
}
