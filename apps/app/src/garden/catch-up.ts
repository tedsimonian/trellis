import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { logFailure } from '../log';
import {
  mintedIn,
  writeGarden,
  writeSpace,
  type AddSpaceCall,
  type CreateGardenCall,
  type GardenToWrite,
  type GardenWriteOutcome,
} from '../onboarding/publish';

import {
  mintedFor,
  placeFor,
  NO_ACCOUNT_NAMES,
  type AccountNames,
  type GardenIdentities,
} from './identities';
import { NO_MEASUREMENT } from './measured-cells';
import {
  deviceSpaceFingerprint,
  heldSpacesFrom,
  recogniseSpace,
  type HeldSpace,
} from './link-space';
import { mintOneAtATime } from './minting';
import type { ReadSpacesCall } from './space-identity';

/**
 * Handing over a garden that was built with no network and never reached the
 * account.
 *
 * Setting up writes the device first and the account after, so a gardener who
 * set their garden up on a train keeps their whole garden. The cost of that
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
 * **A run hands over one place and as many beds as the handset holds.** Only
 * `create_garden` mints a `locations` row, so only the first space of a run
 * reaches it; every space after that joins the place that one made, through
 * `add_space`. A handset holding four beds that never reached the account would
 * otherwise put four rows there for the one town the gardener typed once. See
 * `0021_add_space.sql`.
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
  /** Hands one garden to `create_garden`, which mints the place it sits in. */
  readonly createGarden: CreateGardenCall;
  /** Hands one bed to `add_space`, for a garden whose place the account holds. */
  readonly addSpace: AddSpaceCall;
  /** Writes down what the account turned out to call a space. */
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
  /**
   * What the account still knows a renamed space or container by.
   *
   * A bed the gardener has called something else is recognised by the word the
   * account holds rather than by the word on the screen, and a run that
   * recognised nothing would write the whole garden a second time. See
   * `link-space.ts`.
   */
  readonly readAccountNames: () => PromiseLike<AccountNames>;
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
  readonly timeInvestment: TimeInvestment | null;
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
  names: AccountNames,
): ReadonlyMap<string, number> {
  const counted = new Map<string, number>();
  for (const space of spaces) {
    const print = deviceSpaceFingerprint(space, cellKey, names);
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

/** What one run may try, what it may recognise a space as, and where it is. */
export interface CatchUpPlan {
  /** What the account still knows a renamed space or container by. */
  readonly names: AccountNames;
  /** The outstanding spaces this handset can tell apart from each other. */
  readonly tryable: readonly GardenSpace[];
  /** The rows those spaces may be recognised as. */
  readonly pool: readonly HeldSpace[];
  /** The outstanding spaces it cannot, which are left exactly where they are. */
  readonly alike: readonly string[];
  /**
   * The place the account already holds for this garden, or null where the
   * ledger names none.
   *
   * A space handed over into that place is one `locations` row rather than a
   * second copy of it. Null is the ordinary case here and is exactly right for
   * it: a garden that never reached the account has no place there either, so
   * the first space of a run makes one and the rest join it.
   */
  readonly place: string | null;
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
 * @param names - What the account still knows a renamed space or container by,
 *        which defaults to none for a garden nothing has been renamed in.
 * @returns The plan.
 */
export function catchUpPlan(
  outstanding: readonly GardenSpace[],
  identities: GardenIdentities,
  held: readonly HeldSpace[],
  cellKey: string,
  names: AccountNames = NO_ACCOUNT_NAMES,
): CatchUpPlan {
  const counted = fingerprintCounts(outstanding, cellKey, names);
  const alone = (space: GardenSpace): boolean =>
    counted.get(deviceSpaceFingerprint(space, cellKey, names)) === 1;
  return {
    tryable: outstanding.filter(alone),
    pool: unclaimedRows(held, identities),
    alike: outstanding.filter((space) => !alone(space)).map((space) => space.id),
    place: placeFor(identities),
    names,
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
 * @param timeInvestment - The week the season holds.
 * @returns The field, or nothing.
 */
function weekOf(timeInvestment: TimeInvestment | null): Pick<GardenToWrite, 'timeInvestment'> {
  return timeInvestment === null ? {} : { timeInvestment };
}

/** What one space's turn came to, and where the garden stands afterwards. */
interface Settled {
  readonly outcome: SpaceOutcome;
  /** The place the account holds for this garden, learned or carried forward. */
  readonly place: string | null;
}

/** The place a turn leaves the garden known by: whatever it learned, or what it had. */
function placeAfter(minted: MintedGarden | null, place: string | null): string | null {
  return minted?.location ?? place;
}

/**
 * Hands one space to the account.
 *
 * **Which write depends on whether the garden already has a place there.** A
 * run usually has none, because the garden it is catching up never reached the
 * account at all, and the first space it hands over is what makes one. Every
 * space after that joins it, because a bed of theirs and the bed before it are
 * in the same place and `create_garden` would mint a second row saying so. It
 * is also why the place is threaded through the run rather than read once: the
 * space that made it was written a moment ago and the ledger read that opened
 * the run predates it.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param space - The space to hand over.
 * @param place - The place the account already holds, or null.
 * @returns Whether it reached the account.
 */
async function handOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  place: string | null,
): Promise<GardenWriteOutcome> {
  if (place !== null) {
    return await writeSpace(steps.addSpace, { space, location: place, crops: garden.crops });
  }
  return await writeGarden(steps.createGarden, {
    space,
    cell: garden.cell,
    crops: garden.crops,
    ...weekOf(garden.timeInvestment),
  });
}

/**
 * Writes one space the account does not hold, and writes down what it was
 * called.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param space - The space to hand over.
 * @param place - The place the account already holds, or null.
 * @returns What became of it, and where the garden stands afterwards.
 */
async function mintOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  place: string | null,
): Promise<Settled> {
  const written = await handOne(steps, garden, space, place);
  const minted = mintedIn(written);
  if (minted !== null) await steps.remember(space.id, minted);
  return {
    outcome: written.kind === 'written' ? 'written' : 'waiting',
    place: placeAfter(minted, place),
  };
}

/**
 * One space's turn: recognised and written down, left alone, or handed over.
 *
 * The account is asked before anything is minted, and that ordering is the
 * safety property rather than an optimisation. A write that timed out may well
 * have landed, and its row answers to this space, so it is written down here
 * instead of being minted a second time.
 *
 * A space recognised here also names the place its row sits in, so a run that
 * links one bed and hands over the next knows where the next one goes.
 *
 * @param steps - The calls.
 * @param garden - The measurement, the crops and the week.
 * @param space - The space.
 * @param plan - The rows it may be recognised as, and the names it is recognised by.
 * @param place - The place the account already holds, or null.
 * @returns What became of it, and where the garden stands afterwards.
 */
async function settleOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  plan: CatchUpPlan,
  place: string | null,
): Promise<Settled> {
  const found = recogniseSpace(space, garden.cell.cell_key, plan.pool, plan.names);
  if (found.kind === 'alike') {
    logFailure(GARDEN_NOT_CAUGHT_UP, ACCOUNT_HOLDS_ALIKE);
    return { outcome: 'waiting', place };
  }
  if (found.kind === 'linked') {
    await steps.remember(space.id, found.minted);
    return { outcome: 'linked', place: placeAfter(found.minted, place) };
  }
  return await mintOne(steps, garden, space, place);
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
  let place = plan.place;
  for (const space of plan.tryable) {
    const settled = await settleOne(steps, garden, space, plan, place);
    filed[settled.outcome].push(space.id);
    place = settled.place;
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
  const plan = catchUpPlan(
    outstanding,
    identities,
    heldSpacesFrom(data),
    garden.cell.cell_key,
    await steps.readAccountNames(),
  );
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
