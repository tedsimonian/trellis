import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { GardenSpace, Planting } from '@trellis/domain';

import { logFailure } from '../../model/log';
import {
  mintedFor,
  plantingAccountIdFrom,
  withPlantingAccountIds,
} from '../../model/account-id-ledger';
import type { AccountSpaceRow } from '../../account/link-space';
import {
  claimedPlantings,
  namingFor,
  owedPlantings,
  type OwedPlanting,
} from '../../account/account-naming';
import { documentFor, type AddPlantingCall } from '../writes/publish-planting';
import type { SpaceAccountIdSteps } from '../../account/space-account-ids';

export interface PlantingCatchUpSteps extends Pick<
  SpaceAccountIdSteps,
  'readAccountIds' | 'remember'
> {
  readonly addPlanting: AddPlantingCall;
}

export interface PlantingGround {
  readonly accountRows: readonly AccountSpaceRow[];
  readonly crops: ReadonlyMap<string, CropRecord>;
}

const PLANTING_NOT_CAUGHT_UP = 'a plant on this handset could not be caught up';

const NOT_NAMEABLE = 'the account holds no single plant this one answers to';

async function writePlanting(
  call: AddPlantingCall,
  minted: MintedGarden,
  planting: Planting,
  crops: ReadonlyMap<string, CropRecord>,
): Promise<string | null> {
  const document = documentFor(minted, planting, crops);
  if (document === null) return null;
  const answer = await call(document);
  if (answer.error !== null) {
    logFailure(PLANTING_NOT_CAUGHT_UP, answer.error.message);
    return null;
  }
  return plantingAccountIdFrom(answer.data);
}

async function accountIdFor(
  steps: PlantingCatchUpSteps,
  minted: MintedGarden,
  owed: OwedPlanting,
  ground: PlantingGround,
  claimed: ReadonlySet<string>,
): Promise<string | null> {
  const naming = namingFor(minted, owed.planting, ground.accountRows, claimed);
  if (naming.kind === 'linked') return naming.id;
  if (naming.kind === 'absent') {
    return await writePlanting(steps.addPlanting, minted, owed.planting, ground.crops);
  }
  logFailure(PLANTING_NOT_CAUGHT_UP, NOT_NAMEABLE);
  return null;
}

async function settlePlanting(
  steps: PlantingCatchUpSteps,
  owed: OwedPlanting,
  ground: PlantingGround,
): Promise<void> {
  const accountIds = await steps.readAccountIds();
  const minted = mintedFor(accountIds, owed.spaceId);
  if (minted === null) return;
  const id = await accountIdFor(steps, minted, owed, ground, claimedPlantings(accountIds));
  if (id === null) return;
  await steps.remember(owed.spaceId, withPlantingAccountIds(minted, { [owed.planting.id]: id }));
}

export async function catchUpPlantings(
  steps: PlantingCatchUpSteps,
  spaces: readonly GardenSpace[],
  ground: PlantingGround,
): Promise<void> {
  for (const owed of owedPlantings(spaces, await steps.readAccountIds())) {
    await settlePlanting(steps, owed, ground);
  }
}
