import { useEffect, useRef, useState } from 'react';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { rememberSpace } from './identity-store';
import { rememberMeasuredCell } from './measured-cell-store';
import { gardenReadSteps } from './read-garden';
import { noteGardenNotRead, readFailureCaseOf, type GardenReadCase } from './read-failure';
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
  /**
   * Nothing is known, and this is what the gardener is told about it.
   *
   * The case travels rather than the fault, because the screen states a sentence
   * and there are fewer of those than there are faults.
   * `garden/read-failure.ts` is the one place the second becomes the first, and
   * it is also what says whether the retry below is drawn at all: on the case
   * that is ours, pressing it re-runs the same read against the same refusal for
   * ever.
   */
  | {
      readonly status: 'out-of-reach';
      readonly failure: GardenReadCase;
      readonly retry: () => void;
      /**
       * Whether a read the gardener asked for is still in the air.
       *
       * **This is what keeps the floor on the screen while it runs.** The retry
       * bumps the attempt, and until 13 September 2026 the older answer was
       * thrown away for `reading` on that render, so `app.tsx` drew the shared
       * blank canvas instead: no card, no way out and nothing to press, for as
       * long as the read took. That is about half a minute at worst, and worst
       * on `unreachable`, which is the case a stalled link produces and one of
       * the ones that keeps the retry. So the answer already given stands, and
       * this says a read is running rather than replacing what is drawn.
       *
       * The control draws its working state off it, which is the design
       * system's rule that a control mid-act is never greyed out.
       */
      readonly rereading: boolean;
    };

/** Where the read itself has got to, which only matters while one is wanted. */
type Phase =
  | { readonly kind: 'reading' }
  | { readonly kind: 'no-garden' }
  | { readonly kind: 'out-of-reach'; readonly failure: GardenReadCase };

/** Nothing has been asked yet, which is where every phone starts. */
const READING_PHASE: Phase = { kind: 'reading' };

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
const FIRST: ReadAnswer = { attempt: 0, phase: READING_PHASE };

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
          // Read before the guard, because the line is written here and the
          // line is owed whatever became of the screen. The effect is torn down
          // on an ordinary morning rather than a rare one: the retry bumps
          // `attempt`, and the app's own clock is re-read when the phone comes
          // back to the gardener's hand and when the day turns over. So a read
          // that failed while the app was backgrounded left nothing at all in
          // `adb logcat`, which is the one place this failure is ever visible.
          const phase = phaseOf(outcome);
          if (alive) setAnswer({ attempt, phase });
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
    ? afterRead(answer.phase, retry, answer.attempt !== attempt)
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
 * **An answer already given outlives the read that follows it.** Where the last
 * thing known is that the garden was out of reach, a fresh attempt leaves that
 * on the screen and is reported beside it rather than collapsing to `reading`:
 * the shared canvas falls back to only where nothing has ever answered. See
 * `rereading` above for what that was costing.
 *
 * @param phase - Where the last answered read got to.
 * @param retry - How to ask again.
 * @param rereading - Whether a newer attempt is still in the air.
 * @returns The state.
 */
function afterRead(phase: Phase, retry: () => void, rereading: boolean): GardenRestoreState {
  if (phase.kind === 'out-of-reach')
    return { status: 'out-of-reach', failure: phase.failure, retry, rereading };
  return rereading || phase.kind === 'reading' ? READING : SETTLED;
}

/**
 * What a read that did not produce a garden leaves the screen holding, and the
 * one place its reason is written down.
 *
 * **Every out-of-reach outcome passes through here, including the ones the
 * screen still offers a retry for.** A fault a second press gets past is still a
 * fault worth counting.
 *
 * The line itself has carried the reason since this hook was written; what it
 * could not do until 2 September 2026 is say which kind of failure that reason
 * was about, so every fault wrote one phrase and the only way to tell them apart
 * was to read prose written by whatever refused. `noteGardenNotRead` is what
 * names the fault, and it is the same call that decides the sentence, so the log
 * and the screen can never disagree about which failure this was.
 *
 * @param outcome - A read that did not answer with a garden.
 * @returns Where the read has got to.
 */
function phaseOf(outcome: Exclude<GardenRestoreOutcome, { kind: 'restored' }>): Phase {
  if (outcome.kind !== 'out-of-reach') return { kind: 'no-garden' };
  noteGardenNotRead(outcome.fault, outcome.reason);
  return { kind: 'out-of-reach', failure: readFailureCaseOf(outcome.fault) };
}
