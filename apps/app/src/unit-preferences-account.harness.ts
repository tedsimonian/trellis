import type { UnitPreferences } from '@trellis/domain';
import { Platform } from 'react-native';

import {
  readUnitPreferences as realReadUnitPreferences,
  writeUnitPreferences as realWriteUnitPreferences,
} from './unit-preferences-account.ts';

/**
 * What the account says the gardener reads their numbers in, answered locally
 * where nothing can be reached.
 *
 * `metro.config.js` resolves this file in place of `unit-preferences-account.ts`
 * when the visual harness asks it to, and never otherwise. It is the same
 * arrangement `you/reach-account.harness.ts` is in and for the same reason: the
 * session the web route seeds is a stub the real project would refuse, so a live
 * read in a browser answers nothing and a live write would be an unauthenticated
 * call against a real project on every capture.
 *
 * **It answers nothing rather than an answer.** Nothing is what a phone that
 * cannot reach the account gets, and the store's response to it is to draw the
 * device's copy and write nothing, which is exactly the state a picture of the
 * You tab should show: the two rows state what this handset holds. Standing in
 * with an answer instead would put a value in the picture that no surface asked
 * for.
 *
 * **On a phone it delegates.** A device capture really can reach the account, so
 * what it draws should be what the account said.
 *
 * No surface names a state here, and none needs to: the two rows draw from the
 * device copy either way, and a surface about a unit setting would name what the
 * copy holds rather than what the account does.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/** True where the harness has to answer for itself rather than delegating. */
const STANDING_IN = Platform.OS === 'web';

/**
 * What the account says this gardener reads their numbers in.
 *
 * @returns The stored choice, or null where nobody has answered.
 * @throws {Error} When the row could not be read and nothing stood in for it.
 */
export async function readUnitPreferences(): Promise<UnitPreferences | null> {
  if (STANDING_IN) throw new Error('The visual harness cannot reach the account.');
  return realReadUnitPreferences();
}

/**
 * Stores a change to them, which is nothing wherever the read was stood in for.
 *
 * @param preferences - What the account should say.
 * @throws {Error} When the write did not land and nothing stood in for it.
 */
export async function writeUnitPreferences(preferences: UnitPreferences): Promise<void> {
  if (STANDING_IN) return;
  await realWriteUnitPreferences(preferences);
}
