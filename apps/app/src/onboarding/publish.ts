import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  newGarden,
  newSpace,
  type MintedGarden,
  type NewGarden,
  type NewSpace,
} from '@trellis/db/garden';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { mintedFrom } from '../garden/identities';
import { logFailure } from '../log';

/**
 * Writing the garden the gardener just built into the database, and the order
 * the two writes happen in.
 *
 * The device is where the app reads its season from and the database is where
 * the engine reads gardens from, and until this module existed neither half of
 * the product knew about the other: the reminder lane had no gardener to reach
 * and nothing on a phone survived a reinstall. See the captain's decision of
 * 14 August 2026.
 *
 * **The device copy is written first and it is what the flow depends on.** A
 * gardener has just finished setting up, and losing that because a hosted
 * database was unreachable would be the worst failure this flow has. So the
 * database write happens after the garden is already safe on the phone and it
 * cannot fail the flow.
 *
 * **The screen still says nothing, and that is a decision rather than an
 * obvious one.** This comment used to close on "nothing has been lost", which
 * was true when it was written and stopped being true on 14 August 2026:
 * `create_garden` arrived in `0017_garden_creation.sql`, the hosted project did
 * not yet hold that migration, and the write therefore failed for everybody
 * every time. A garden that is only on a handset is lost with the handset.
 *
 * **The migration is applied now, so a failure here is no longer that one.**
 * Checked against the development project on 29 August 2026, with two read-only
 * commands: `pnpm db:drift` reports it level on all 45 migrations, and an
 * unauthenticated `POST /rest/v1/rpc/create_garden` answers `P0001
 * create_garden needs a signed-in caller`, which is the function's own guard
 * rather than a function PostgREST cannot find. So this write reaches a
 * function that is there, and what is left is the ordinary failure a phone in a
 * garden with no signal has. That is a fact about one hosted project on one
 * day and it can change again in either direction, which is what `supabase
 * migration list --linked` exists to ask; the second project, which was deleted on or about 31
 * August 2026, was 25 migrations behind on the same day and gave a different
 * answer.
 *
 * What a gardener is told about a write that did not land is still the design
 * system's to write and no card draws the state, so
 * `docs/design-requests/2026-08-18-a-garden-that-did-not-reach-the-account.md`
 * asks for one and nothing here invents a sentence in the meantime. The
 * catch-up below is what gives that state an honest end, which is the one thing
 * the request said it was missing.
 *
 * **Until it is answered the failure is recorded rather than spoken.** Every
 * `not-written` reason goes to the log on its way back, which is what
 * `component-states.html` means by "the code goes to the log", and it is done
 * here rather than at the call site because the call site is where it was
 * dropped: a reason a caller has to remember to read is a reason that goes
 * missing again.
 *
 * Nothing here retries, and that is the deliberate half. `create_garden` mints
 * a new garden every time it is called, because a garden carries no identity of
 * its own before the call, so a request that timed out may well have landed and
 * asking again is how one garden becomes two.
 *
 * **A garden that did not reach the database is a garden still on the device,
 * and it is caught up rather than abandoned.** `garden/catch-up.ts` is that
 * write, and it is not a retry: it asks the account which spaces the gardener
 * owns, hands over only a garden no row answers to, and leaves a garden it
 * cannot tell apart from one already there exactly where it is. That is why it
 * is a separate module reached from a separate trigger rather than a loop
 * around this call. The write here takes its turn through `garden/minting.ts`
 * so the two can never be in the air together; `use-onboarding.ts` is where the
 * turn is taken and says why.
 *
 * The rules are here and the Supabase call is passed in, which is the split
 * `profile.ts`, `sign-out.ts` and `record/send.ts` already keep in this app.
 */

/** What one attempt at writing the garden produced. */
export type GardenWriteOutcome =
  | {
      readonly kind: 'written';
      /**
       * What the database calls the rows it just wrote, or null where the
       * answer could not be read.
       *
       * The garden is written either way, which is why this is a field on
       * `written` rather than a third outcome. A null here is a garden with no
       * identities recorded for it, which is exactly the state a garden written
       * before `0019_garden_identities.sql` is in, and it is caught up the same
       * way: by asking the database to name the space. See
       * `garden/link-space.ts`.
       */
      readonly minted: MintedGarden | null;
    }
  /**
   * Nothing was written, and the reason is for a log rather than for a screen.
   *
   * It is already in that log by the time this is answered, so a caller that
   * only wants to know whether the garden reached the account may read `kind`
   * and drop the rest. See `notWritten` below.
   */
  | { readonly kind: 'not-written'; readonly reason: string };

/**
 * The one call this module makes, supplied by the caller.
 *
 * Narrowed to a single call rather than taking the Supabase client, so the
 * behaviour can be driven in a test without a React Native runtime behind it.
 */
export type CreateGardenCall = (garden: NewGarden) => PromiseLike<{
  /** The identities the function minted, untyped until slice 5 generates them. */
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/**
 * The other write, for a bed joining a place the account already holds.
 *
 * Its own call rather than a flag on the one above, because the two functions
 * take different documents and answer for different states: `create_garden`
 * writes a place and `add_space` names one. Which of them a flow reaches is
 * decided by whether this handset can name the garden's place at all; see
 * `placeFor` in `garden/identities.ts`.
 */
export type AddSpaceCall = (space: NewSpace) => PromiseLike<{
  /** The identities the function minted, untyped until slice 5 generates them. */
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/** Everything the database needs to know about a garden that has just been built. */
export interface GardenToWrite {
  readonly space: GardenSpace;
  /** The measured cell the phone derived, before the terrain guard. */
  readonly cell: ClimateCell;
  /** The curated record behind every crop the space plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /**
   * How much time they said they would give, which lands on their profile row.
   *
   * It travels with the garden because it is the answer the plan beside those
   * rows was built against, and because a phone that is replaced has nowhere
   * else to read it from: until `0020` nothing wrote the week at all, so a
   * garden read back was planned against a default rather than an answer.
   */
  readonly timeInvestment?: TimeInvestment;
}

/**
 * Writes one garden, and never throws whatever happens.
 *
 * A phone in a garden with no signal is the ordinary case, and so is a hosted
 * database that is briefly not there. Both have to leave the gardener with the
 * garden they just built and a flow that finished.
 *
 * @param call - How to reach `create_garden`.
 * @param garden - The garden, its cell and the crops it plants.
 * @returns Whether the database now holds it.
 */
export async function writeGarden(
  call: CreateGardenCall,
  garden: GardenToWrite,
): Promise<GardenWriteOutcome> {
  try {
    const { data, error } = await call(newGarden(garden));
    if (error !== null) return notWritten(error.message);
    return { kind: 'written', minted: mintedFrom(data) };
  } catch (thrown) {
    return notWritten(reasonFrom(thrown));
  }
}

/** One bed, and the place the account already holds for the garden it joins. */
export interface SpaceToWrite {
  readonly space: GardenSpace;
  /** The `locations` row it attaches to, which the function checks is theirs. */
  readonly location: string;
  /** The curated record behind every crop the space plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/**
 * Writes one bed into a place that already exists, and never throws whatever
 * happens.
 *
 * No climate cell travels with it, which is the one thing that makes this
 * easier to send than a whole garden: the place already names the cell, so a
 * handset that measured nothing has nothing missing. Before this the same bed
 * went through `create_garden`, which needs a measurement, so a bed described
 * on a handset holding none stayed on the handset.
 *
 * No week travels with it either. Step 4 is asked once and
 * `onboarding/carry-over.ts` carries the answer into this flow rather than
 * asking again, so sending it back would let a stale copy overwrite an answer
 * the gardener has since corrected. `0021_add_space.sql` says the same.
 *
 * @param call - How to reach `add_space`.
 * @param bed - The bed, the place it joins and the crops it plants.
 * @returns Whether the database now holds it.
 */
export async function writeSpace(
  call: AddSpaceCall,
  bed: SpaceToWrite,
): Promise<GardenWriteOutcome> {
  try {
    const { data, error } = await call(
      newSpace({ location_id: bed.location, space: bed.space, crops: bed.crops }),
    );
    if (error !== null) return notWritten(error.message);
    return { kind: 'written', minted: mintedFrom(data) };
  } catch (thrown) {
    return notWritten(reasonFrom(thrown));
  }
}

/**
 * What the log calls a garden that did not reach the database.
 *
 * A fixed phrase rather than a sentence, because it is what a maintainer greps
 * for. It is not gardener prose and no screen draws it; what a screen would say
 * is the open request the module header names.
 */
const GARDEN_NOT_WRITTEN = 'the garden did not reach the account';

/**
 * One write that did not happen, with its reason recorded before it is
 * answered.
 *
 * Both ways this write can fail come through here, so there is one place the
 * recording can be forgotten from rather than three.
 *
 * Exported for the one caller that refuses to make the write at all: setting up
 * a second space sends the measured cell this handset kept, and a handset that
 * kept none has nothing honest to send. Answering through here is what keeps
 * that refusal in the log beside every other reason a garden did not reach the
 * account.
 *
 * @param reason - Why it did not happen, in the words of whatever refused it.
 * @returns The outcome the caller gets.
 */
export function notWritten(reason: string): GardenWriteOutcome {
  logFailure(GARDEN_NOT_WRITTEN, reason);
  return { kind: 'not-written', reason };
}

/**
 * What the database called the garden it just wrote, or null.
 *
 * Here rather than at the call site so that reading the outcome is one call
 * rather than a pair of checks repeated by every flow that finishes a garden.
 *
 * @param outcome - What the write produced.
 * @returns The identities worth writing down, or null.
 */
export function mintedIn(outcome: GardenWriteOutcome): MintedGarden | null {
  return outcome.kind === 'written' ? outcome.minted : null;
}

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/** The two acts finishing a flow performs, in the order they happen. */
export interface FinishSteps {
  /** Writes the garden to the device, which is what ends the flow. */
  readonly plant: () => Promise<void>;
  /** Writes it to the database, which cannot fail the flow. */
  readonly publish: () => Promise<GardenWriteOutcome>;
}

/** What finishing a flow did. */
export type FinishOutcome =
  | { readonly kind: 'finished'; readonly write: GardenWriteOutcome }
  /** The garden could not be built at all, which is the only failure a screen states. */
  | { readonly kind: 'failed'; readonly reason: string };

/**
 * Finishes a flow: the device first, then the database.
 *
 * The order is the whole of this function and it is the boundary the slice was
 * built around. The gardener's answers become a garden on the phone, and only
 * once that has happened does anything reach for the network. A database that
 * is not there therefore costs the gardener nothing at all.
 *
 * @param steps - The two acts.
 * @returns What happened, with the database write's own answer carried along.
 */
export async function finishGarden(steps: FinishSteps): Promise<FinishOutcome> {
  try {
    await steps.plant();
  } catch (thrown) {
    return { kind: 'failed', reason: reasonFrom(thrown) };
  }
  return { kind: 'finished', write: await steps.publish() };
}
