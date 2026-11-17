import type { MintedGarden } from '@trellis/db/garden-write';
import type { GardenSpace } from '@trellis/domain';

import { type AccountNames, type AccountIds, mintedFor } from '../../model/account-id-ledger';
import { accountSpaceRowsFrom, linkSpace } from '../sync/link-space';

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
  const minted = mintedFor(await steps.readAccountIds(), space.id);
  if (minted !== null) return minted;
  const linked = linkSpace(
    space,
    cellKey,
    accountSpaceRowsFrom(await answered(steps.readSpaces)),
    await steps.readAccountNames(),
  );
  if (linked === null) return null;
  await steps.remember(space.id, linked);
  return linked;
}
