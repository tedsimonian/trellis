import { containerColumns, type ContainerColumns, type MintedGarden } from '@trellis/db/garden';
import type { Container, GardenSpace } from '@trellis/domain';

import { withContainerIdentity } from './identities';
import { mintedForSpace, type SpaceIdentitySteps } from './space-identity';

/**
 * Writing one more thing to plant in into the database.
 *
 * The same shape `publish-planting.ts` keeps, and for the same reasons written
 * out there: **the device copy is written first and it is what the flow depends
 * on**, so a gardener sees the new bed whatever the network is doing, this runs
 * afterwards, it cannot fail the flow, and it says nothing on any screen because
 * there is nothing they could do about it.
 *
 * **Nothing here retries.** `add_container` is not idempotent and cannot be: a
 * container carries no identity of its own before the call, and a gardener who
 * really does add two identical grow bags on one morning must be able to say so.
 * A request that timed out may well have landed, so asking again is how one bed
 * becomes two.
 *
 * **What the database called the row is written down as it lands**, which is the
 * half that is not optional. `plantingTarget` reads a container's identity out
 * of the same ledger, so a container the account named and the device did not
 * write down is a container no plant can ever be added to.
 */

/** What one attempt at writing the container produced. */
export type ContainerWriteOutcome =
  | { readonly kind: 'written'; readonly containerId: string }
  /** The reason is for a log rather than for a screen; see the note above. */
  | { readonly kind: 'not-written'; readonly reason: string };

/** One container, as the document `add_container` takes. */
export interface NewContainerInSpace extends ContainerColumns {
  /** The `garden_spaces` row it joins. */
  readonly garden_space_id: string;
}

/**
 * Hands one container to `add_container`.
 *
 * The answer carries the identity the function minted for the row, read rather
 * than declared because the client carries no generated database types yet.
 */
export type AddContainerCall = (container: NewContainerInSpace) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/** Everything this needs from outside the app, and from the device. */
export interface ContainerWriteSteps extends SpaceIdentitySteps {
  readonly addContainer: AddContainerCall;
}

/** Said when the database could not be asked to name the space at all. */
const NO_SPACE_IDENTITY = 'the database holds no space this container could join';

/** Said when the answer carried no identity for the row it wrote. */
const NO_CONTAINER_IDENTITY = 'the database named no container for this bed';

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/** A send that did not happen, as the outcome states it. */
function refused(reason: string): ContainerWriteOutcome {
  return { kind: 'not-written', reason };
}

/**
 * Sends the container, and records what the row turned out to be called.
 *
 * @param steps - The database call and the device write.
 * @param minted - What the database calls the space it is joining.
 * @param space - The space, for the identifier the ledger is kept under.
 * @param container - The container, as the device's own copy holds it.
 * @returns What the database now holds.
 */
async function sendOne(
  steps: ContainerWriteSteps,
  minted: MintedGarden,
  space: GardenSpace,
  container: Container,
): Promise<ContainerWriteOutcome> {
  const answer = await steps.addContainer({
    garden_space_id: minted.space,
    ...containerColumns(container),
  });
  if (answer.error !== null) return refused(answer.error.message);
  const named = identityFrom(answer.data);
  if (named === null) return refused(NO_CONTAINER_IDENTITY);
  await steps.remember(space.id, withContainerIdentity(minted, container.id, named));
  return { kind: 'written', containerId: named };
}

/**
 * What the database called the row, out of whatever the call answered with.
 *
 * `add_container` returns the identifier alone, exactly as `add_planting` does,
 * so the answer is a string and anything else is a client that has changed shape
 * under this code rather than a container that failed to be written.
 *
 * @param answer - Whatever the call returned.
 * @returns The identity, or null.
 */
function identityFrom(answer: unknown): string | null {
  return typeof answer === 'string' && answer.length > 0 ? answer : null;
}

/**
 * Writes the container the gardener just described, and never throws.
 *
 * A phone in a garden with no signal is the ordinary case, and so is a hosted
 * database that is briefly not there. Both have to leave the gardener with the
 * bed they just added and a flow that finished.
 *
 * @param steps - The device read, the database call and the device write.
 * @param space - The space it is joining, as the device's own copy holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @param container - The container.
 * @returns What the database now holds.
 */
export async function publishContainer(
  steps: ContainerWriteSteps,
  space: GardenSpace,
  cellKey: string,
  container: Container,
): Promise<ContainerWriteOutcome> {
  try {
    const minted = await mintedForSpace(steps, space, cellKey);
    if (minted === null) return refused(NO_SPACE_IDENTITY);
    return await sendOne(steps, minted, space, container);
  } catch (thrown) {
    return refused(reasonFrom(thrown));
  }
}
