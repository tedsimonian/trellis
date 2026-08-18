import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace, WeeklyTimeBudget } from '@trellis/domain';

import { logFailure } from '../log';
import {
  mintedIn,
  writeGarden,
  type CreateGardenCall,
  type GardenToWrite,
} from '../onboarding/publish';

import { mintedFor, type GardenIdentities } from './identities';
import { NO_MEASUREMENT } from './measured-cells';
import {
  deviceSpaceFingerprint,
  heldSpacesFrom,
  recogniseSpace,
  type HeldSpace,
} from './link-space';
import { mintOneAtATime } from './minting';
import type { ReadSpacesCall } from './publish-planting';

/**
 * Handing over a garden that was built with no network and never reached the
 * account.
 *
 * Setting up writes the device first and the account after, so a gardener who
 * answered seven screens on a train keeps their whole garden. The cost of that
 * order is this: nothing retries, because `create_garden` mints a new garden on
 * every call, so a garden that missed the account stayed on one handset and was
 * lost with it. `garden/link-space.ts` closed the case where the rows exist and
 * the phone lost track of them; this closes the case where there are no rows.
 *
 * **The measurement is carried rather than taken again, and that is the whole
 * of the decision behind this module.** The write needs the climate cell the
 * archive measured for the gardener's coordinate, and the season keeps only the
 * guarded reading the terrain guard produced from it. Deriving a fresh one
 * instead would read a different thirty years, because `climateNormalWindow`
 * takes its window from the year it is called in, and the account would then
 * hold frost dates the plan on the phone was never built against: the engine
 * taking over would move the gardener's work with nothing they could see to
 * explain it. `garden/measured-cells.ts` is where the measurement is kept and
 * says the same thing at more length.
 *
 * **Duplicating a garden is worse than waiting, so nothing here writes on
 * faith.** Four things could each make one garden into two, and each has its own
 * answer.
 *
 * - Running twice. The ledger names a space the moment it reaches the account,
 *   and a space the ledger names is not outstanding. A first run whose write
 *   failed leaves nothing in the ledger, and the second run's read is what
 *   decides again.
 * - Running while an earlier write is still in the air. Every act that can mint
 *   takes its turn through `garden/minting.ts`, which covers the read as well
 *   as the write, so no run ever reads an account another write has not reached
 *   yet. Setting up's own write takes the same turn.
 * - Running after the match route in `link-space.ts` already claimed the
 *   garden. That route writes the ledger, so the space is not outstanding.
 * - A handset holding several gardens. Every space is settled on its own, a row
 *   another space is already known by is taken out of what may be recognised,
 *   and two spaces on one handset that answer to the same description are both
 *   left alone rather than one of them being guessed at.
 *
 * The fifth is the write that timed out and landed anyway, and it is the reason
 * the account is read before anything is sent: a row that answers to the space
 * is that space, so it is written down and nothing new is minted.
 *
 * The rules are here and every call is passed in, which is the split
 * `onboarding/publish.ts`, `garden/publish-planting.ts` and `garden/restore.ts`
 * all keep. Nothing is said to the gardener, for the reason
 * `onboarding/publish.ts` gives at length: no card in the design system draws
 * this state, and
 * `docs/design-requests/2026-08-18-a-garden-that-did-not-reach-the-account.md`
 * is where an answer is being asked for.
 */

/** Everything this needs from outside the app, and from the device. */
export interface CatchUpSteps {
  /** What the app has already been told the account calls this garden. */
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
  /** The spaces the gardener owns, which is what a garden is recognised against. */
  readonly readSpaces: ReadSpacesCall;
  /** Hands one garden to `create_garden`. */
  readonly createGarden: CreateGardenCall;
  /** Writes down what the account turned out to call a space. */
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
}

/** The garden on this handset, and the measurement behind it. */
export interface GardenToCatchUp {
  /** Every space the season holds, in the order the gardener added them. */
  readonly spaces: readonly GardenSpace[];
  /**
   * The measured cell for the garden's place, before the terrain guard, or null
   * where this handset holds no measurement for it.
   *
   * Null is a garden that cannot be sent, rather than one to send a guess for.
   * See the note above.
   */
  readonly cell: ClimateCell | null;
  /** The curated record behind every crop the garden plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** The week the gardener said they have, or null where nobody asked. */
  readonly timeBudget: WeeklyTimeBudget | null;
}

/** The same garden, once it is known to have a measurement behind it. */
interface MeasuredGarden extends GardenToCatchUp {
  readonly cell: ClimateCell;
}

/** What one run of the catch-up did, by the device's own name for each space. */
export interface CatchUpOutcome {
  /** Spaces this run put in the account. */
  readonly written: readonly string[];
  /** Spaces the account already held, now written down in the ledger. */
  readonly linked: readonly string[];
  /** Spaces still on this handset alone, whatever the reason. */
  readonly waiting: readonly string[];
}

/** What one space's turn came to. */
type SpaceOutcome = keyof CatchUpOutcome;

/** A run that settled nothing, built once because it carries nothing. */
const NOTHING: CatchUpOutcome = { written: [], linked: [], waiting: [] };

/**
 * What the log calls a garden this could not hand over.
 *
 * A fixed phrase rather than a sentence, because it is what a maintainer greps
 * for, and its own rather than the one `onboarding/publish.ts` writes, so the
 * first attempt and the catch-up can be told apart in one log.
 */
const GARDEN_NOT_CAUGHT_UP = 'a garden on this handset could not be caught up';

/** Said where more than one space in the account answers to the one in hand. */
const ACCOUNT_HOLDS_ALIKE = 'the account holds more than one space this one answers to';

/** Said where two spaces on this handset answer to the same description. */
const HANDSET_HOLDS_ALIKE = 'this handset holds two spaces that answer to the same description';

/**
 * The spaces on this handset the account has never named.
 *
 * The ledger is the whole of the question. It holds what `create_garden`
 * answered with for a garden written from this version onwards, what the match
 * route learned for one written before that, and what a garden read back out of
 * the account names itself by; a space in none of those has never reached it.
 *
 * @param spaces - Every space the season holds.
 * @param identities - What the account has been said to call them.
 * @returns The spaces still to hand over.
 */
export function outstandingSpaces(
  spaces: readonly GardenSpace[],
  identities: GardenIdentities,
): readonly GardenSpace[] {
  return spaces.filter((space) => mintedFor(identities, space.id) === null);
}

/** How many outstanding spaces answer to each description. */
function fingerprintCounts(
  spaces: readonly GardenSpace[],
  cellKey: string,
): ReadonlyMap<string, number> {
  const counted = new Map<string, number>();
  for (const space of spaces) {
    const print = deviceSpaceFingerprint(space, cellKey);
    counted.set(print, (counted.get(print) ?? 0) + 1);
  }
  return counted;
}

/**
 * The rows no space on this handset is already known by.
 *
 * A row the ledger already names is that space written down, exactly, by the
 * function that wrote it. Leaving it in what a second space may be recognised as
 * is how a gardener's second bed comes to be linked to their first one's row,
 * after which its own plants would go into the wrong bed and it would never
 * reach the account at all.
 *
 * @param held - Every space the account says this gardener owns.
 * @param identities - What the account has been said to call this garden.
 * @returns The rows still unaccounted for.
 */
function unclaimedRows(
  held: readonly HeldSpace[],
  identities: GardenIdentities,
): readonly HeldSpace[] {
  const known = new Set(Object.values(identities).map((minted) => minted.space));
  return held.filter((row) => !known.has(row.id));
}

/** What one run may try, and what it may recognise a space as. */
export interface CatchUpPlan {
  /** The outstanding spaces this handset can tell apart from each other. */
  readonly tryable: readonly GardenSpace[];
  /** The rows those spaces may be recognised as. */
  readonly pool: readonly HeldSpace[];
  /** The outstanding spaces it cannot, which are left exactly where they are. */
  readonly alike: readonly string[];
}

/**
 * What a run may do, worked out before it does any of it.
 *
 * **Two spaces on one handset that answer to the same description are both left
 * alone.** That is the same refusal `link-space.ts` makes about two rows, made
 * on the other side and for the same reason: a row answering to both of them
 * says nothing about which of them it is, so linking one and minting the other
 * would put one bed's plants in the other bed and leave the second bed's own
 * plants nowhere. The gardener can tell the two apart and this cannot, so it
 * waits rather than guessing.
 *
 * @param outstanding - The spaces the account has never named.
 * @param identities - What the account has been said to call this garden.
 * @param held - Every space the account says this gardener owns.
 * @param cellKey - The climate cell the garden's place sits in.
 * @returns The plan.
 */
export function catchUpPlan(
  outstanding: readonly GardenSpace[],
  identities: GardenIdentities,
  held: readonly HeldSpace[],
  cellKey: string,
): CatchUpPlan {
  const counted = fingerprintCounts(outstanding, cellKey);
  const alone = (space: GardenSpace): boolean =>
    counted.get(deviceSpaceFingerprint(space, cellKey)) === 1;
  return {
    tryable: outstanding.filter(alone),
    pool: unclaimedRows(held, identities),
    alike: outstanding.filter((space) => !alone(space)).map((space) => space.id),
  };
}

/**
 * The week to send, in the shape the write states it.
 *
 * Absent rather than null where nobody was asked, because `create_garden` reads
 * an absent week as "leave whatever the profile already holds" and a gardener
 * may have answered on another handset. The season carries null for the seeded
 * garden and for nothing else.
 *
 * @param timeBudget - The week the season holds.
 * @returns The field, or nothing.
 */
function weekOf(timeBudget: WeeklyTimeBudget | null): Pick<GardenToWrite, 'timeBudget'> {
  return timeBudget === null ? {} : { timeBudget };
}

/**
 * Mints one garden for a space the account does not hold, and writes down what
 * it was called.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param space - The space to hand over.
 * @returns Whether it reached the account.
 */
async function mintOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
): Promise<SpaceOutcome> {
  const written = await writeGarden(steps.createGarden, {
    space,
    cell: garden.cell,
    crops: garden.crops,
    ...weekOf(garden.timeBudget),
  });
  const minted = mintedIn(written);
  if (minted !== null) await steps.remember(space.id, minted);
  return written.kind === 'written' ? 'written' : 'waiting';
}

/**
 * One space's turn: recognised and written down, left alone, or handed over.
 *
 * The account is asked before anything is minted, and that ordering is the
 * safety property rather than an optimisation. A write that timed out may well
 * have landed, and its row answers to this space, so it is written down here
 * instead of being minted a second time.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param space - The space.
 * @param pool - The rows it may be recognised as.
 * @returns What became of it.
 */
async function settleOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  pool: readonly HeldSpace[],
): Promise<SpaceOutcome> {
  const found = recogniseSpace(space, garden.cell.cell_key, pool);
  if (found.kind === 'alike') {
    logFailure(GARDEN_NOT_CAUGHT_UP, ACCOUNT_HOLDS_ALIKE);
    return 'waiting';
  }
  if (found.kind === 'linked') {
    await steps.remember(space.id, found.minted);
    return 'linked';
  }
  return await mintOne(steps, garden, space);
}

/**
 * Every space of the plan in turn, filed under what became of it.
 *
 * One at a time rather than together, which is what `sendEach` in
 * `publish-planting.ts` does and for the same reason: a phone in a garden pays
 * for every request, and each turn is a write that must not be made twice.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param plan - What this run may try, and what it may recognise.
 * @returns What the run did.
 */
async function settleEach(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  plan: CatchUpPlan,
): Promise<CatchUpOutcome> {
  const filed: Record<SpaceOutcome, string[]> = {
    written: [],
    linked: [],
    waiting: [...plan.alike],
  };
  for (const space of plan.tryable) {
    filed[await settleOne(steps, garden, space, plan.pool)].push(space.id);
  }
  return filed;
}

/**
 * One run against a garden that has a measurement behind it.
 *
 * @param steps - The calls.
 * @param garden - The garden.
 * @returns What the run did.
 */
async function runCatchUp(steps: CatchUpSteps, garden: MeasuredGarden): Promise<CatchUpOutcome> {
  const identities = await steps.readIdentities();
  const outstanding = outstandingSpaces(garden.spaces, identities);
  if (outstanding.length === 0) return NOTHING;
  const { data, error } = await steps.readSpaces();
  if (error !== null) throw new Error(error.message);
  const plan = catchUpPlan(outstanding, identities, heldSpacesFrom(data), garden.cell.cell_key);
  if (plan.alike.length > 0) logFailure(GARDEN_NOT_CAUGHT_UP, HANDSET_HOLDS_ALIKE);
  return await settleEach(steps, garden, plan);
}

/**
 * Hands over whatever of this garden the account does not hold, and never
 * throws whatever happens.
 *
 * A phone in a garden with no signal is the ordinary case, and so is a hosted
 * database that is briefly not there. Both leave the gardener with the garden
 * they already have and a run that says so.
 *
 * @param steps - The device read, the two account calls and the device write.
 * @param garden - The spaces, the measurement, the crops and the week.
 * @returns What the run did.
 */
export function catchUpGarden(
  steps: CatchUpSteps,
  garden: GardenToCatchUp,
): Promise<CatchUpOutcome> {
  return mintOneAtATime(async () => {
    const { cell } = garden;
    if (cell === null) {
      logFailure(GARDEN_NOT_CAUGHT_UP, NO_MEASUREMENT);
      return NOTHING;
    }
    try {
      return await runCatchUp(steps, { ...garden, cell });
    } catch (thrown) {
      logFailure(GARDEN_NOT_CAUGHT_UP, thrown instanceof Error ? thrown.message : String(thrown));
      return NOTHING;
    }
  });
}
