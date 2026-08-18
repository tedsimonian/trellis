import { useSyncExternalStore } from 'react';

import { watchForeground } from '../device-signals';
import type { PermissionState } from './asking';
import { createPermissionWatch, type PermissionSource } from './permission-watch';
import { readPermission } from './platform';

/**
 * The phone half of the permission watch: the real platform read and the real
 * foreground signal.
 *
 * The rule this file holds is in `permission-watch.ts` and is tested there.
 * This is the edge, in the same shape `use-reachability.ts` is the edge for the
 * network: platform calls, no decisions.
 */
const deviceSource: PermissionSource = { read: readPermission, watchForeground };

/**
 * The app's one permission watch.
 *
 * At module scope on purpose, exactly as the clock and the reachability watch
 * are: the You tab's daily-message row and the screen behind it both draw this
 * answer, and two watches would let the row say one thing while the screen it
 * opens said another.
 */
const appPermission = createPermissionWatch(deviceSource);

/**
 * Asks the platform again now.
 *
 * The one caller is `use-push.ts`, after it has put the platform's own dialog
 * up. See `PermissionWatch.refresh`.
 */
export function refreshNotificationPermission(): void {
  appPermission.refresh();
}

/**
 * What the platform says about being allowed to reach this phone.
 *
 * Subscribing rather than reading is what makes the answer change: the watch
 * asks again when the app returns to the foreground, which is what a gardener
 * who has gone to the phone's own settings and come back has just done.
 *
 * @returns The permission. `unknown` before the first answer.
 */
export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(appPermission.subscribe, appPermission.read);
}
