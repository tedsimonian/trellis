import type { CropRecord } from '@trellis/crop-schema/pure';
import { newPlanting, type MintedGarden, type NewPlantingInSpace } from '@trellis/db/garden';
import type { GardenSpace, Planting } from '@trellis/domain';

import { mintedFor, plantingTarget, type GardenIdentities } from './identities';
import { heldSpacesFrom, linkSpace } from './link-space';

/**
 * Writing plants the gardener has just added into the database, and the order
 * the two writes happen in.
 *
 * The same shape onboarding's own garden write keeps, and for the same reasons.
 * **The device copy is written first and it is what the flow depends on**: the
 * gardener sees the plant in their bed whatever the network is doing, and a
 * database that is briefly not there costs them nothing. So this runs after the
 * season already holds the plants, it cannot fail the flow, and it says nothing
 * to the gardener, because there is nothing they could do about it.
 *
 * **Nothing here retries, and that is deliberate.** `add_planting` is not
 * idempotent and cannot be: a planting carries no identity of its own before the
 * call, and a gardener who really does sow two rows of one crop on one morning
 * must be able to say so. A request that timed out may well have landed, so
 * asking again is how one plant becomes two. That is the same reasoning
 * `create_garden` is not retried under, written down in `0018_add_planting.sql`.
 *
 * The rules are here and the three calls are passed in, which is the split
 * `profile.ts`, `sign-out.ts`, `record/send.ts` and `onboarding/publish.ts` all
 * keep.
 */

/** What one attempt at writing the plants produced. */
export type PlantingWriteOutcome =
  | { readonly kind: 'written'; readonly count: number }
  /** The reason is for a log rather than for a screen; see the note above. */
  | { readonly kind: 'not-written'; readonly reason: string; readonly count: number };

/** Hands one planting to `add_planting`. */
export type AddPlantingCall = (
  planting: NewPlantingInSpace,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Asks the database to name the spaces this gardener owns. */
export type ReadSpacesCall = () => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/** Everything this needs from outside the app, and from the device. */
export interface PlantingWriteSteps {
  /** What the app has already been told the database calls this garden. */
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
  readonly readSpaces: ReadSpacesCall;
  readonly addPlanting: AddPlantingCall;
  /** Records what a garden written before the identities existed turned out to be. */
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
}

/** The plants, and everything needed to say where they go. */
export interface PlantingsToWrite {
  /** The space they are going into, as the device's own copy holds it. */
  readonly space: GardenSpace;
  /** The climate cell the garden's place sits in, which helps name the space. */
  readonly cellKey: string;
  /** The plantings, in the order the gardener ticked them. */
  readonly plantings: readonly Planting[];
  /** The curated record behind every crop they name, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/** Said when the database could not be asked to name the space at all. */
const NO_SPACE_IDENTITY = 'the database holds no space this one can be recognised as';

/** Said when a plant names a container the database has never named. */
const NO_CONTAINER_IDENTITY = 'the database holds no container this plant can stand in';

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/**
 * Whatever a read answered with, refusing a read that failed.
 *
 * @param call - The read.
 * @returns The rows.
 * @throws {Error} When the database refused the read, which is caught above and
 *   becomes a write that did not happen.
 */
async function answered(call: ReadSpacesCall): Promise<unknown> {
  const { data, error } = await call();
  if (error !== null) throw new Error(error.message);
  return data;
}

/**
 * What the database calls this space, from the ledger or by asking.
 *
 * The ledger first, because it is the answer `create_garden` gave when it wrote
 * the rows and is therefore exact. Asking is for a garden written before the
 * function answered with anything, and what it learns is written down so it is
 * only ever asked once. See `link-space.ts`.
 *
 * @param steps - The calls.
 * @param garden - The space and the cell its place sits in.
 * @returns The identities, or null where nothing could name the space.
 */
async function mintedForSpace(
  steps: PlantingWriteSteps,
  garden: PlantingsToWrite,
): Promise<MintedGarden | null> {
  const held = mintedFor(await steps.readIdentities(), garden.space.id);
  if (held !== null) return held;
  const linked = linkSpace(
    garden.space,
    garden.cellKey,
    heldSpacesFrom(await answered(steps.readSpaces)),
  );
  if (linked === null) return null;
  await steps.remember(garden.space.id, linked);
  return linked;
}

/**
 * One planting, as the document `add_planting` takes, or null where the two rows
 * it would go into cannot both be named.
 *
 * @param minted - What the database calls the space and its containers.
 * @param planting - The planting.
 * @param crops - The curated record behind every crop, keyed by slug.
 * @returns The document, or null.
 */
function documentFor(
  minted: MintedGarden,
  planting: Planting,
  crops: ReadonlyMap<string, CropRecord>,
): NewPlantingInSpace | null {
  const target = plantingTarget(minted, planting);
  const record = crops.get(planting.crop_slug);
  if (target === null || record === undefined) return null;
  return newPlanting({ ...target, planting, record });
}

/**
 * Sends each plant in turn, stopping at the first the database would not take.
 *
 * One at a time rather than together, because the count of what landed is what
 * the outcome carries and a batch that half failed could not state one. It stops
 * at the first refusal for the reason the answer outbox stops at the first
 * unreachable send: the rest would fail the same way, and every attempt costs
 * the phone a request it could have kept.
 *
 * @param call - How to reach `add_planting`.
 * @param minted - What the database calls the space and its containers.
 * @param garden - The plants and the records behind them.
 * @returns What landed.
 */
async function sendEach(
  call: AddPlantingCall,
  minted: MintedGarden,
  garden: PlantingsToWrite,
): Promise<PlantingWriteOutcome> {
  let count = 0;
  for (const planting of garden.plantings) {
    const document = documentFor(minted, planting, garden.crops);
    if (document === null) return { kind: 'not-written', reason: NO_CONTAINER_IDENTITY, count };
    const { error } = await call(document);
    if (error !== null) return { kind: 'not-written', reason: error.message, count };
    count += 1;
  }
  return { kind: 'written', count };
}

/**
 * Writes the plants the gardener just added, and never throws whatever happens.
 *
 * A phone in a garden with no signal is the ordinary case, and so is a hosted
 * database that is briefly not there. Both have to leave the gardener with the
 * plant they just added and a flow that finished.
 *
 * @param steps - The device read, the two database calls and the device write.
 * @param garden - The space, its cell, the plants and their records.
 * @returns How many of them the database now holds.
 */
export async function publishPlantings(
  steps: PlantingWriteSteps,
  garden: PlantingsToWrite,
): Promise<PlantingWriteOutcome> {
  try {
    const minted = await mintedForSpace(steps, garden);
    if (minted === null) return { kind: 'not-written', reason: NO_SPACE_IDENTITY, count: 0 };
    return await sendEach(steps.addPlanting, minted, garden);
  } catch (thrown) {
    return { kind: 'not-written', reason: reasonFrom(thrown), count: 0 };
  }
}
