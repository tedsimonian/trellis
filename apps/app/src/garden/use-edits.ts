import type { GardenSpace } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { editsOwed, knownAfter, NOTHING_PUBLISHED, type PublishedAnswers } from './edits';
import {
  forgetAccountName,
  readAccountNames,
  readIdentities,
  rememberSpace,
} from './identity-store';
import {
  postContainerLabel,
  postContainerFilled,
  postEmptyHandedPickings,
  postHardeningProgress,
  postJobDone,
  postPlantingContainer,
  postPlantingCount,
  postPlantingCover,
  postPlantingEnded,
  postSpaceSun,
  postGreenhouseThermometer,
  postGreenhouseVentilation,
  postContainerSize,
  postContainerQuantity,
  postContainerResting,
  postSpaceResting,
  postRestOffer,
  postRestWhileAway,
  postStillTending,
  postPlantingWatered,
  postSupplyMark,
  postPlantingShadeUp,
  postPlantingSown,
  postPlantingStage,
  postSpaceName,
  postSpacePurpose,
  postStillPicking,
} from './post-edit';
import { readOwnSpaces } from './post-planting';
import { publishEdits } from './publish-edit';

/**
 * Everything that changes about a garden reaching the account, wherever the
 * gardener is standing.
 *
 * The edge, in the shape every other boundary in this app keeps: the rules are
 * `garden/edits.ts` and `garden/publish-edit.ts`, which are pure, and the real
 * device stores and the thirteen real account calls are here.
 *
 * **The season is the trigger, because the season is where the answer lands.**
 * `use-season.tsx` folds every press into whatever React holds, so the settled
 * answer is the one this reads: two presses of the counted field inside one tick
 * are two plants and one send. That is also why the wiring is not on the screen
 * the press was made on -- the Garden tab is where four of the six answers are
 * given, but a gardener who presses and immediately switches tabs has still
 * given it. The other two are given on the Tasks screen and never touch the
 * Garden tab at all: `season/use-sown.ts` puts the seed in the ground the moment
 * a sowing job is answered Done and records where that job says it went, and
 * this reads the season it left behind, along with the stage a plant reached
 * when the gardener answered a question about what it looks like.
 *
 * **One run at a time, and each one reads the answers again when its turn
 * comes.** Two changes to one garden have to reach the account in the order the
 * gardener made them, and two requests in the air together can land in either;
 * `record/send.ts` drains its outbox one at a time for the same reason. A run
 * whose turn finds nothing left owed does nothing at all.
 *
 * **One answer is one attempt, and the app's own clock is what buys a second
 * one.** A send that did not land leaves the answer owed, and trying it again on
 * every render would be a request per frame for as long as a phone had no
 * signal. So it is tried once, and then once more when the day turns over or the
 * app comes back to the gardener's hand, which are the two events
 * `season/use-forecast-refresh.ts` and `garden/use-catch-up.ts` already treat as
 * "a phone that had no signal has one again".
 *
 * It says nothing and draws nothing. The gardener's own garden holds the answer
 * either way, and what did not happen goes to the log; see `../log.ts`.
 */

/** The calls this makes, gathered once because they never change. */
const STEPS = {
  readIdentities,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
  forgetAccountName,
  setName: postSpaceName,
  setLabel: postContainerLabel,
  setFilled: postContainerFilled,
  setPurpose: postSpacePurpose,
  setCount: postPlantingCount,
  setContainer: postPlantingContainer,
  setSown: postPlantingSown,
  setStage: postPlantingStage,
  setCover: postPlantingCover,
  setMark: postSupplyMark,
  setJobDone: postJobDone,
  setWatered: postPlantingWatered,
  setHardened: postHardeningProgress,
  setShaded: postPlantingShadeUp,
  setEmptyHanded: postEmptyHandedPickings,
  setStillPicking: postStillPicking,
  setEnded: postPlantingEnded,
  setSun: postSpaceSun,
  setThermometer: postGreenhouseThermometer,
  setVents: postGreenhouseVentilation,
  setContainerSize: postContainerSize,
  setContainerCount: postContainerQuantity,
  setContainerResting: postContainerResting,
  setResting: postSpaceResting,
  recordRestWhileAway: postRestWhileAway,
  recordRestOffer: postRestOffer,
  setStillTending: postStillTending,
};

/** What one instance of this hook remembers between runs. */
interface Held {
  /** What the account is known to hold, which is what landed and nothing else. */
  known: PublishedAnswers;
  /** The answers as they stood at the last attempt, which is what gates a new one. */
  tried: PublishedAnswers;
}

/**
 * Sends whatever is still owed when this run's turn comes.
 *
 * The answers are read again here rather than at the moment the run was queued,
 * so a run that was queued behind another finds the account as that one left it.
 *
 * @param held - What this hook remembers, which this updates.
 * @param spaces - The garden as it stood when the run was queued.
 * @param cellKey - The climate cell the garden's place sits in.
 */
async function runOnce(
  held: { current: Held },
  spaces: readonly GardenSpace[],
  cellKey: string,
): Promise<void> {
  const owed = editsOwed(spaces, held.current.known);
  if (owed.length === 0) return;
  const sent = await publishEdits(STEPS, { spaces, cellKey, edits: owed });
  held.current = { ...held.current, known: knownAfter(spaces, held.current.known, sent) };
}

/** Sends the answers the gardener has changed, one run at a time. */
export function useGardenEdits(): void {
  const { season } = useSeasonStore();
  const clock = useClock();
  // A ref rather than state, because it settles a write that has already
  // happened and must not draw anything again.
  const held = useRef<Held>({ known: NOTHING_PUBLISHED, tried: NOTHING_PUBLISHED });
  // The instant a second attempt was last bought, held rather than counted:
  // React hands the same clock back until the day turns over or the app
  // returns, so every render in between finds its own instant already spent.
  const acted = useRef<Date | null>(null);
  // The runs already taken, which the next one waits behind. It never rejects,
  // so a run that ended badly delays the next one and does nothing worse.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (season === null) return;
    const spaces = season.spaces;
    const cellKey = season.climate.cell_key;
    if (acted.current !== clock) {
      acted.current = clock;
      held.current = { ...held.current, tried: held.current.known };
    }
    // A garden a run has never seen owes neither of the answers a row is
    // written whole with: a bed or a plant that has just appeared already
    // carries them. It does owe a seed in the ground, which is never written
    // that way; `edits.ts` says why. Taking the rest here rather than inside the
    // run is what keeps an ordinary render from queueing work, since
    // `useSeason` builds a fresh season object every time.
    const owed = editsOwed(spaces, held.current.tried);
    held.current = {
      known: knownAfter(spaces, held.current.known, []),
      tried: knownAfter(spaces, held.current.tried, owed),
    };
    if (owed.length === 0) return;
    queue.current = queue.current.then(
      () => runOnce(held, spaces, cellKey),
      () => runOnce(held, spaces, cellKey),
    );
  }, [season, clock]);
}
