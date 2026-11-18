import type { GardenSpace } from '@trellis/domain';

import {
  mintedFor,
  type AccountNames,
  type AccountIds,
  type MintedGarden,
} from '../model/account-id-ledger';
import { readAccountSpaces, type ReadSpacesCall } from '../backend/stored-garden';
import { linkSpace } from './link-space';

export interface SpaceAccountIdSteps {
  readonly readAccountIds: () => PromiseLike<AccountIds>;
  readonly readSpaces: ReadSpacesCall;
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
  readonly readAccountNames: () => PromiseLike<AccountNames>;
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
    await readAccountSpaces(steps.readSpaces),
    await steps.readAccountNames(),
  );
  if (linked === null) return null;
  await steps.remember(space.id, linked);
  return linked;
}
