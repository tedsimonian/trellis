import { Platform } from 'react-native';

import { useLinger as realUseLinger } from './use-linger.ts';

/**
 * A message that stands still, so the visual harness can photograph one.
 *
 * `metro.config.js` resolves this file in place of `use-linger.ts` when the
 * harness asks it to, and never otherwise. Without it every picture of a failure
 * is a picture of the surface the failure had already left: the shutter opens
 * after the bundle, the paint, the readiness gate and every press, which is well
 * past the four seconds the shortest message stands for.
 *
 * **On a phone it delegates.** A message that never leaves is the defect this
 * whole change exists to remove, and the device route photographs a real build
 * doing the real thing. That is the rule `read-build-identity.harness.ts`
 * records from 19 August 2026: a stand-in answers the question a browser cannot,
 * and hands every other platform back to the module it stood in for.
 *
 * The swipe is untouched on either platform, because a browser can be swiped and
 * nothing about it depends on a timer.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/**
 * Lets a message take itself away, unless a browser is watching.
 *
 * @param linger - How long it stands, or null where it waits to be pushed.
 * @param onLingered - What to do when the time is up.
 */
export function useLinger(linger: number | null, onLingered: () => void): void {
  realUseLinger(Platform.OS === 'web' ? null : linger, onLingered);
}
