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
 * **The one state worth a picture cannot be reached in a browser.** A read that
 * did not happen needs a Supabase project that refuses one, and the harness has
 * no server to refuse anything: the browser route signs in against a stub and
 * carries no project at all, so every read fails for the wrong reason or not at
 * all depending on what the machine's network is doing. The surface the app
 * draws instead of setting up is a real screen a gardener meets on a train, and
 * it needs a picture in both palettes like every other one.
 *
 * The other two answers are already photographed by the surfaces around this
 * one: a garden that came back is every signed-in surface, because the harness
 * seeds a season, and a gardener with none is the onboarding set.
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
 * The states, under the names a surface asks for them by.
 *
 * The names are `tools/visual-harness/src/surfaces.ts`'s own, so a surface and
 * the state it draws are one word rather than two that have to be kept in step.
 */
const STATES: Readonly<Record<string, GardenRestoreOutcome>> = {
  'garden-out-of-reach': { kind: 'out-of-reach', reason: HARNESS_REASON },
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
  return flag === null ? null : (STATES[flag] ?? null);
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
