import type { MintedGarden } from '@trellis/db/garden-write';
import type { GardenSpace } from '@trellis/domain';

import { type AccountNames, type AccountIds, mintedFor } from '../../model/account-id-ledger';
import { heldSpacesFrom, linkSpace } from '../sync/link-space';

export type ReadSpacesCall = () => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export interface SpaceAccountIdSteps {
  readonly readAccountIds: () => PromiseLike<AccountIds>;
  readonly readSpaces: ReadSpacesCall;
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
  readonly readAccountNames: () => PromiseLike<AccountNames>;
}

async function answered(call: ReadSpacesCall): Promise<unknown> {
  const { data, error } = await call();
  if (error !== null) throw new Error(error.message);
  return data;
}

export async function mintedForSpace(
  steps: SpaceAccountIdSteps,
  space: GardenSpace,
  cellKey: string,
): Promise<MintedGarden | null> {
  const held = mintedFor(await steps.readAccountIds(), space.id);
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
