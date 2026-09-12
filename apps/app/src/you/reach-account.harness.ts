import { Platform, type PlatformOSType } from 'react-native';

import { readReach as realReadReach, writeReach as realWriteReach } from './reach-account.ts';
import { ACCOUNT_DEFAULT_REACH, type Reach } from './reach';

/**
 * What the account says about being reached, answered locally where nothing can
 * be read.
 *
 * `metro.config.js` resolves this file in place of `reach-account.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **In a browser it cannot delegate.** The session the web route seeds is a stub
 * the real project would refuse, so a live read there answers nothing at all:
 * the row would be missing from every picture of the You tab, which is not a
 * state the app has. The write is swallowed for the same reason. Nothing is
 * being changed on an account that does not exist, and a rejected write would
 * put the screen's failure card in a picture of its resting state.
 *
 * **On a phone it delegates, and it did not until 19 August 2026.** The `catch`
 * around the storage read answered the account default rather than falling
 * through, and Hermes has no `globalThis.localStorage`, so every device picture
 * drew a row that had never been read. A phone can reach the account, so what it
 * draws should be what the account said, including the state where it could not
 * be reached at all: a read that did not land is a state the app really has, and
 * inventing an answer in its place is what makes a device picture less true.
 *
 * **The flag still names a state on either platform**, because it is what a
 * surface asks for; what the platform decides is only what happens where nothing
 * was named. Where a state is named the write is swallowed on both, since a
 * named state is a fiction and storing one would put it on a real account.
 *
 * What it does not stand in for is any drawing. The row, the screen, both
 * controls and every sentence are the real ones.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/**
 * Where the harness names which state it wants. Device storage, as the others
 * are.
 *
 * One key answers every surface that draws a stored answer about being reached,
 * because they all read one store: `use-reach.ts` is held once for the app, so
 * the You tab's row and the notification settings view behind it cannot say
 * different things. A surface about either names a state
 * and a surface about neither says nothing and gets the row the app draws.
 */
export const HARNESS_REACH_KEY = 'trellis.harness.reach.v1';

/**
 * The three states, under the names a surface asks for them by.
 *
 * The names are `reachAt` in `tools/visual-harness/src/surfaces.ts`, so a
 * surface and the answer it stands on are one word rather than two kept in step
 * by hand. All three are stated even though one of them is the account's own
 * answer, because a surface that names `on` has asked for it and must get it
 * wherever it is run.
 *
 * `frost-off` is the answer nothing could store until 11 September 2026, when
 * the captain settled that every notification is the gardener's to answer. It
 * is stated here so the view can be photographed in it: a picture of a frost
 * warning switched off is what says the row really carries a press.
 */
const STATES: Readonly<Record<string, Reach>> = {
  on: ACCOUNT_DEFAULT_REACH,
  off: { ...ACCOUNT_DEFAULT_REACH, answers: { daily_message: false } },
  'frost-off': { ...ACCOUNT_DEFAULT_REACH, answers: { frost_warning: false } },
};

/**
 * What the harness stands in for, given the platform and what a surface named.
 *
 * @param os - The platform the app is running on.
 * @param named - Whatever the harness wrote, or null where it wrote nothing.
 * @returns The answer to stand in with, or null to read the account.
 */
export function reachAsked(os: PlatformOSType, named: string | null): Reach | null {
  return STATES[named ?? ''] ?? (os === 'web' ? ACCOUNT_DEFAULT_REACH : null);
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
    return globalThis.localStorage.getItem(HARNESS_REACH_KEY);
  } catch {
    return null;
  }
}

/**
 * The answer this run stands in for, read once at module load.
 *
 * The flag is written before the bundle loads and nothing clears it while the
 * app runs, so reading it again on every attempt would answer the same thing at
 * the cost of a storage read per read.
 */
const ASKED: Reach | null = reachAsked(Platform.OS, markRead());

/**
 * What the account says about reaching this gardener.
 *
 * @returns The state the harness stands in for, or the account's own answer.
 * @throws {Error} When the row could not be read and nothing stood in for it.
 */
export async function readReach(): Promise<Reach> {
  return ASKED ?? (await realReadReach());
}

/**
 * Stores a change to it, which is nothing wherever the read was stood in for.
 *
 * @param reach - What the account should say.
 * @throws {Error} When the write did not land and nothing stood in for it.
 */
export async function writeReach(reach: Reach): Promise<void> {
  if (ASKED !== null) return;
  await realWriteReach(reach);
}
