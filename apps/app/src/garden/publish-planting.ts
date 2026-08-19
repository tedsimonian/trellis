import type { CropRecord } from '@trellis/crop-schema/pure';
import { newPlanting, type MintedGarden, type NewPlantingInSpace } from '@trellis/db/garden';
import type { GardenSpace, Planting } from '@trellis/domain';

import { plantingIdentityFrom, plantingTarget, withPlantingIdentities } from './identities';
import { mintedForSpace, type SpaceIdentitySteps } from './space-identity';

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
 * **What the database called each plant is written down as it lands.** It is
 * the identity a count changed on that plant afterwards is written by, and this
 * is the only moment it is ever said: `add_planting` answers with the row it
 * wrote, and nothing on a handset could work it out. See `identities.ts` and
 * `0022_changing_a_bed_and_its_plants.sql`.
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

/**
 * Hands one planting to `add_planting`.
 *
 * The answer carries the identity the function minted for the row, which is
 * what a count changed on that plant afterwards is written by. It is read
 * rather than declared, because the client carries no generated database types
 * yet; see `plantingIdentityFrom`.
 */
export type AddPlantingCall = (planting: NewPlantingInSpace) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/** Everything this needs from outside the app, and from the device. */
export interface PlantingWriteSteps extends SpaceIdentitySteps {
  readonly addPlanting: AddPlantingCall;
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

/** What one run of sends did, and what the database called what landed. */
interface SentPlantings {
  readonly outcome: PlantingWriteOutcome;
  /**
   * The identity of every plant that landed, by the device's own name for it.
   *
   * Carried out rather than written from inside, so one run writes the ledger
   * once. A plant the answer could not be read for is absent rather than
   * guessed at, which costs that one plant its count and nothing else.
   */
  readonly named: ReadonlyMap<string, string>;
}

/** A send that did not happen, as the outcome states it. */
function refused(reason: string, count: number): PlantingWriteOutcome {
  return { kind: 'not-written', reason, count };
}

/**
 * Writes down what the database called one plant, where it said.
 *
 * @param named - What has been named so far, which this adds to.
 * @param plantingId - The identifier the device knows the planting by.
 * @param answer - Whatever `add_planting` returned.
 */
function nameOne(named: Map<string, string>, plantingId: string, answer: unknown): void {
  const minted = plantingIdentityFrom(answer);
  if (minted !== null) named.set(plantingId, minted);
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
 * @returns What landed, and what the database called it.
 */
async function sendEach(
  call: AddPlantingCall,
  minted: MintedGarden,
  garden: PlantingsToWrite,
): Promise<SentPlantings> {
  const named = new Map<string, string>();
  let count = 0;
  for (const planting of garden.plantings) {
    const document = documentFor(minted, planting, garden.crops);
    if (document === null) return { outcome: refused(NO_CONTAINER_IDENTITY, count), named };
    const answer = await call(document);
    if (answer.error !== null) return { outcome: refused(answer.error.message, count), named };
    nameOne(named, planting.id, answer.data);
    count += 1;
  }
  return { outcome: { kind: 'written', count }, named };
}

/**
 * Records what the database called the plants that landed.
 *
 * Nothing is written where nothing landed, so a run that reached no plant
 * leaves the ledger exactly as it was.
 *
 * @param steps - The device write.
 * @param spaceId - The identifier the device knows the space by.
 * @param minted - What the database already called that space.
 * @param sent - What this run did.
 */
async function rememberNamed(
  steps: PlantingWriteSteps,
  spaceId: string,
  minted: MintedGarden,
  sent: SentPlantings,
): Promise<void> {
  if (sent.named.size === 0) return;
  await steps.remember(spaceId, withPlantingIdentities(minted, Object.fromEntries(sent.named)));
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
    const minted = await mintedForSpace(steps, garden.space, garden.cellKey);
    if (minted === null) return refused(NO_SPACE_IDENTITY, 0);
    const sent = await sendEach(steps.addPlanting, minted, garden);
    await rememberNamed(steps, garden.space.id, minted, sent);
    return sent.outcome;
  } catch (thrown) {
    return refused(reasonFrom(thrown), 0);
  }
}
