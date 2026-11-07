import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { GardenSpace, Planting } from '@trellis/domain';

import { logFailure } from '../../crash/log';
import {
  mintedFor,
  plantingIdentityFrom,
  withPlantingIdentities,
  type GardenIdentities,
} from '../../model/identities';
import type { HeldSpace } from './link-space';
import { claimedPlantings, namingFor, owedPlantings, type OwedPlanting } from './account-naming';
import { documentFor, type AddPlantingCall } from '../writes/publish-planting';

export interface PlantingCatchUpSteps {
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
  readonly addPlanting: AddPlantingCall;
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
}

export interface PlantingGround {
  readonly held: readonly HeldSpace[];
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
  return plantingIdentityFrom(answer.data);
}

async function accountIdFor(
  steps: PlantingCatchUpSteps,
  minted: MintedGarden,
  owed: OwedPlanting,
  ground: PlantingGround,
  claimed: ReadonlySet<string>,
): Promise<string | null> {
  const naming = namingFor(minted, owed.planting, ground.held, claimed);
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
  const identities = await steps.readIdentities();
  const minted = mintedFor(identities, owed.spaceId);
  if (minted === null) return;
  const id = await accountIdFor(steps, minted, owed, ground, claimedPlantings(identities));
  if (id === null) return;
  await steps.remember(owed.spaceId, withPlantingIdentities(minted, { [owed.planting.id]: id }));
}

export async function catchUpPlantings(
  steps: PlantingCatchUpSteps,
  spaces: readonly GardenSpace[],
  ground: PlantingGround,
): Promise<void> {
  for (const owed of owedPlantings(spaces, await steps.readIdentities())) {
    await settlePlanting(steps, owed, ground);
  }
}
