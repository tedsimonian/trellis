import type { MintedGarden } from '@trellis/db/garden';
import type { GardenSpace } from '@trellis/domain';

import { type AccountNames, type GardenIdentities, mintedFor } from './identities';
import { heldSpacesFrom, linkSpace } from './link-space';

/**
 * What the database calls one space of this garden, which every write into an
 * existing garden begins by asking.
 *
 * The app keys its garden on identifiers it minted itself, so a plant going
 * into a bed, a count changed on one, and an answer corrected about the bed
 * itself all need the same thing first: the row the account holds. Naming it is
 * one question with one answer, so it is asked in one place rather than once per
 * flow.
 *
 * The ledger first, because it is the answer `create_garden` or `add_space`
 * gave when it wrote the rows and is therefore exact. Asking is for a garden
 * written before those functions answered with anything, and what it learns is
 * written down so it is only ever asked once. See `identities.ts` and
 * `link-space.ts`.
 *
 * The rules are here and every call is passed in, which is the split
 * `publish-planting.ts`, `restore.ts` and `catch-up.ts` all keep.
 */

/** Asks the database to name the spaces this gardener owns. */
export type ReadSpacesCall = () => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

/** Everything naming a space needs from the device and from the account. */
export interface SpaceIdentitySteps {
  /** What the app has already been told the database calls this garden. */
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
  readonly readSpaces: ReadSpacesCall;
  /** Records what a garden written before the identities existed turned out to be. */
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
  /**
   * What the account still knows a renamed space or container by.
   *
   * A space is recognised by the word the account holds and not by the word on
   * the screen, because a gardener may now call a bed something else. See
   * `link-space.ts` and `accountNameFor` in `identities.ts`.
   */
  readonly readAccountNames: () => PromiseLike<AccountNames>;
}

/**
 * Whatever a read answered with, refusing a read that failed.
 *
 * @param call - The read.
 * @returns The rows.
 * @throws {Error} When the database refused the read, which the caller above
 *   catches and turns into a write that did not happen.
 */
async function answered(call: ReadSpacesCall): Promise<unknown> {
  const { data, error } = await call();
  if (error !== null) throw new Error(error.message);
  return data;
}

/**
 * What the database calls this space, from the ledger or by asking.
 *
 * @param steps - The calls.
 * @param space - The space, as the device's own copy holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @returns The identities, or null where nothing could name the space.
 */
export async function mintedForSpace(
  steps: SpaceIdentitySteps,
  space: GardenSpace,
  cellKey: string,
): Promise<MintedGarden | null> {
  const held = mintedFor(await steps.readIdentities(), space.id);
  if (held !== null) return held;
  const linked = linkSpace(
    space,
    cellKey,
    heldSpacesFrom(await answered(steps.readSpaces)),
    await steps.readAccountNames(),
  );
  if (linked === null) return null;
  await steps.remember(space.id, linked);
  return linked;
}
