import type { GardenReadFault } from './read-failure.ts';
import {
  restoreGarden as realRestoreGarden,
  type GardenReadSteps,
  type GardenRestoreOutcome,
  type GardenRestoreRequest,
} from './restore.ts';

/**
 * What the read of the gardener's garden answered, named by the harness rather
 * than arrived at.
 *
 * `metro.config.js` resolves this file in place of `restore.ts` when the visual
 * harness asks it to, and never otherwise.
 *
 * **No answer of this read can be arrived at in a browser, so every one of them
 * is named.** The harness signs in against a stub session no real project can
 * decode and carries no project at all, so a read that is allowed to happen
 * fails whatever the answer was meant to be. A surface that did not name one
 * therefore drew the out-of-reach screen wherever setting up belonged, and
 * between 18 August 2026 and this file that was every onboarding surface: the
 * whole of onboarding went unphotographed for a day because this table held one
 * of the three answers instead of all of them.
 *
 * **It delegates unless it is asked not to.** Off the flag, this is the real
 * read, so a build without this file draws exactly what a harness run does.
 * Nothing here stands in for a drawing: the card, its heading, its sentence and
 * its one control are the app's own.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/** Where the harness names which state it wants. Device storage, as the others are. */
export const HARNESS_GARDEN_READ_KEY = 'trellis.harness.garden-read.v1';

/**
 * The reason a read did not happen, which never reaches a screen.
 *
 * The outcome carries it for a log, and `garden/copy.ts` is what a gardener is
 * told. It says so here because a stand-in that put a plausible sentence in this
 * field would be inviting somebody to draw it.
 */
const HARNESS_REASON = 'the harness named this state';

/**
 * Which fault the named state stands in for.
 *
 * `never_delivered` because it is the one of the six whose sentence has always
 * been drawn: the harness photographs the surface a phone out of range gets, and
 * the other three cases are named surfaces of their own the day somebody wants a
 * picture of them. `garden/read-failure.ts` is where the four are.
 */
const HARNESS_FAULT: GardenReadFault = 'never_delivered';

/**
 * The states, keyed by the answer of the read each one stands in for.
 *
 * **Keyed by the answer rather than by a name of the harness's own**, so that a
 * fourth answer added to `GardenRestoreOutcome` fails to typecheck here rather
 * than being quietly uncovered. Covering two of three answers is exactly the
 * shape of the failure this table caused, and a key the compiler counts is the
 * only thing that stops it happening again. `gardenReadAt` in
 * `tools/visual-harness/src/surfaces.ts` is the same three words, so a surface
 * and the answer it stands on are one word rather than two kept in step by hand.
 *
 * `restored` is the one answer no stand-in can give and the one that needs
 * none. It would have to carry a whole planned season, and a surface that wants
 * a garden already gets the seeded one written to the device instead; the app
 * asks the database only where the device holds none, so on those surfaces this
 * read never runs at all. It stands here as the answer covered by never being
 * asked for, and it is null rather than absent so that this table can be read as
 * the whole of what the harness does about the read.
 */
const STATES: Readonly<Record<GardenRestoreOutcome['kind'], GardenRestoreOutcome | null>> = {
  'no-garden': { kind: 'no-garden' },
  'out-of-reach': { kind: 'out-of-reach', fault: HARNESS_FAULT, reason: HARNESS_REASON },
  restored: null,
};

/**
 * The state this run stands in for, read once at module load.
 *
 * The flag is written before the bundle loads and nothing clears it while the
 * app runs, so reading it again on every attempt would answer the same thing at
 * the cost of a storage read per read.
 */
const ASKED: GardenRestoreOutcome | null = (() => {
  let flag: string | null = null;
  try {
    flag = globalThis.localStorage.getItem(HARNESS_GARDEN_READ_KEY);
  } catch {
    return null;
  }
  // Walked rather than indexed, because the flag is a string off device storage
  // and the table is keyed on the read's own three answers. Reading it by index
  // would need a cast that says the string is one of them, which is the claim
  // being tested.
  return Object.entries(STATES).find(([answer]) => answer === flag)?.[1] ?? null;
})();

/**
 * Reads this gardener's garden back.
 *
 * @param steps - The four reads and the forecast, which are ignored under the flag.
 * @param request - Now, and every curated crop the app carries.
 * @returns The state the harness named, or the app's own answer.
 */
export async function restoreGarden(
  steps: GardenReadSteps,
  request: GardenRestoreRequest,
): Promise<GardenRestoreOutcome> {
  return ASKED ?? (await realRestoreGarden(steps, request));
}

export { readIsWanted } from './restore.ts';
export type {
  GardenReadSteps,
  GardenRestoreOutcome,
  GardenRestoreRequest,
  ReadAnswer,
  RestoredIdentity,
} from './restore.ts';
