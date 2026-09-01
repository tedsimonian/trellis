import { useEffect, useRef, useState } from 'react';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { logFailure } from '../log';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { rememberSpace } from './identity-store';
import { rememberMeasuredCell } from './measured-cell-store';
import { gardenReadSteps } from './read-garden';
import { readIsWanted, restoreGarden, type GardenRestoreOutcome } from './restore';

/**
 * The read that puts a gardener back in their own garden, wired to the app.
 *
 * `restore.ts` holds the rule and this is the wiring, which is the split every
 * surface in this app keeps. It runs once the device has answered and only when
 * the device holds nothing: a phone that already has the gardener's season needs
 * no read at all, and asking anyway is how one garden becomes two on the screen.
 *
 * **What it does with what it finds is three different things.** A garden is
 * planted, which opens the app on it. No garden is the gardener's first run, and
 * setting up is where they belong. A read that could not happen settles on
 * neither: `app.tsx` draws the surface that says so, and the control on it comes
 * back here.
 */

/** Where the read has got to, which is what the app's own gate reads. */
export type GardenRestoreState =
  /** The device or the database has not answered yet, so nothing is drawn. */
  | { readonly status: 'reading' }
  /** There is either a garden or an answer that there is none. */
  | { readonly status: 'settled' }
  /** Nothing is known, and this is the way to ask again. */
  | { readonly status: 'out-of-reach'; readonly retry: () => void };

/** Where the read itself has got to, which only matters while one is wanted. */
type Phase = 'reading' | 'no-garden' | 'out-of-reach';

/**
 * What the log calls a garden that could not be read back.
 *
 * A fixed phrase rather than a sentence, in the shape `GARDEN_NOT_WRITTEN` in
 * `onboarding/publish.ts` already takes, because it is what a maintainer greps
 * for. It is not gardener prose and no screen draws it.
 */
const GARDEN_NOT_READ = 'the garden could not be read back';

/** The two states with nothing to press on them, built once. */
const READING: GardenRestoreState = { status: 'reading' };
const SETTLED: GardenRestoreState = { status: 'settled' };

/** Where a read got to, and which attempt got there. */
interface ReadAnswer {
  /**
   * The attempt this answer is about.
   *
   * Held beside the phase so that pressing the retry is reading again by
   * derivation rather than by a setter: an answer to an older attempt is a read
   * still running. Clearing it inside the effect instead would be a state change
   * during render, which is a cascade React tells you not to write.
   */
  readonly attempt: number;
  readonly phase: Phase;
}

/** Nothing asked yet, which is where every phone starts. */
const FIRST: ReadAnswer = { attempt: 0, phase: 'reading' };

/**
 * Reads the gardener's garden back where the device holds none.
 *
 * The clock is a dependency of the read rather than something read inside it,
 * which is the rule every screen in this app keeps. It also earns a retry nobody
 * has to press: the app's one clock is re-read when the app comes back to the
 * gardener's hand, so a phone that had no signal on a train tries again when it
 * is opened at home.
 *
 * @returns Whether the app may draw yet, and what to draw.
 */
export function useGardenRestore(): GardenRestoreState {
  const store = useSeasonStore();
  const clock = useClock();
  const [answer, setAnswer] = useState<ReadAnswer>(FIRST);
  const [attempt, setAttempt] = useState(FIRST.attempt);

  // The device has the last word and is read first. `readIsWanted` holds why,
  // and holds it in a pure module so the rule that stops one garden becoming
  // two is covered without a renderer.
  const wanted = readIsWanted(store.reading, store.season !== null);

  // The store's own writer, held rather than depended on. It calls React's own
  // setters and closes over nothing else, so an older copy of it does exactly
  // what the newest one would; depending on it would restart the read every
  // time the provider re-rendered.
  const plant = useRef(store.plant);
  useEffect(() => {
    plant.current = store.plant;
  });

  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    void restoreGarden(gardenReadSteps, { now: clock, catalogue: CROP_CATALOGUE }).then(
      async (outcome: GardenRestoreOutcome) => {
        if (outcome.kind !== 'restored') {
          // A read that failed knows exactly why and the screen says only that
          // the garden could not be reached, which is the one thing a gardener
          // can act on. So the reason goes to the log rather than being thrown
          // away here: six reference tables answering with nought rows looked
          // from the outside exactly like a gardener with no garden, and
          // nothing anywhere recorded the difference.
          if (outcome.kind === 'out-of-reach') logFailure(GARDEN_NOT_READ, outcome.reason);
          if (alive) setAnswer({ attempt, phase: outcome.kind });
          return;
        }
        // The ledger first and the season after. Both are this gardener's own
        // garden, and the ledger is what lets a plant added to it reach the
        // database; a season on the screen with no ledger behind it is the
        // state this whole slice exists to end.
        //
        // The measurement is written beside it, because the season keeps the
        // guarded reading and a space added to this garden afterwards has to be
        // handed over with what the archive said. See `garden/measured-cells.ts`.
        //
        // All of it is written whether or not this hook is still mounted,
        // because what the database calls those rows is true either way and
        // writing it twice writes the same thing. Only the season waits on the
        // screen.
        await Promise.all([
          ...outcome.identities.map((held) => rememberSpace(held.spaceId, held.minted)),
          rememberMeasuredCell(outcome.measured),
        ]);
        if (alive) plant.current(outcome.wire);
      },
    );
    return () => {
      alive = false;
    };
  }, [wanted, clock, attempt]);

  const retry = (): void => {
    setAttempt((current) => current + 1);
  };
  return wanted
    ? afterRead(answer.attempt === attempt ? answer.phase : 'reading', retry)
    : withoutRead(store.reading);
}

/**
 * What the gate is told where the database is not being asked at all.
 *
 * Either the device has not answered yet, or it answered with a garden. Nothing
 * else can leave a read unwanted.
 *
 * @param reading - Whether the device is still answering.
 * @returns The state.
 */
function withoutRead(reading: boolean): GardenRestoreState {
  return reading ? READING : SETTLED;
}

/**
 * What the gate is told where it is.
 *
 * A gardener the database has no garden for is settled, not unfinished: setting
 * up is exactly where they belong, and it is the one answer that must never be
 * confused with a read that did not happen.
 *
 * @param phase - Where the read has got to.
 * @param retry - How to ask again.
 * @returns The state.
 */
function afterRead(phase: Phase, retry: () => void): GardenRestoreState {
  if (phase === 'out-of-reach') return { status: 'out-of-reach', retry };
  return phase === 'reading' ? READING : SETTLED;
}
