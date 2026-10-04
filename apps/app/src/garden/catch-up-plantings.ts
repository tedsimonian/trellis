import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden';
import type { GardenSpace, Planting } from '@trellis/domain';

import { logFailure } from '../crash/log';
import {
  mintedFor,
  plantingIdentityFor,
  plantingIdentityFrom,
  withPlantingIdentities,
  type GardenIdentities,
} from '../model/identities';
import type { HeldPlanting, HeldSpace } from './link-space';
import { documentFor, type AddPlantingCall } from './publish-planting';

export interface PlantingCatchUpSteps {
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
  readonly addPlanting: AddPlantingCall;
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
}

export interface OwedPlanting {
  readonly spaceId: string;
  readonly planting: Planting;
}

export interface PlantingGround {
  readonly held: readonly HeldSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
}

const PLANTING_NOT_CAUGHT_UP = 'a plant on this handset could not be caught up';

const ACCOUNT_HOLDS_ALIKE = 'the account holds more than one plant this one answers to';

const ENDED = new Set(['harvested', 'failed', 'removed']);

export function owedPlantings(
  spaces: readonly GardenSpace[],
  identities: GardenIdentities,
): readonly OwedPlanting[] {
  return spaces.flatMap((space) => {
    const minted = mintedFor(identities, space.id);
    if (minted === null) return [];
    return space.plantings
      .filter((planting) => plantingIdentityFor(minted, planting.id) === null)
      .map((planting) => ({ spaceId: space.id, planting }));
  });
}

function claimedPlantings(identities: GardenIdentities): ReadonlySet<string> {
  return new Set(
    Object.values(identities).flatMap((minted) => Object.values(minted.plantings ?? {})),
  );
}

function heldPlantingsOf(
  minted: MintedGarden,
  held: readonly HeldSpace[],
): readonly HeldPlanting[] {
  return held.find((space) => space.id === minted.space)?.plantings ?? [];
}

function answering(
  minted: MintedGarden,
  planting: Planting,
  held: readonly HeldSpace[],
  claimed: ReadonlySet<string>,
): readonly HeldPlanting[] {
  const container = minted.containers[planting.container_id];
  return heldPlantingsOf(minted, held).filter(
    (row) =>
      row.container_id === container &&
      row.crops.slug === planting.crop_slug &&
      !ENDED.has(row.status) &&
      !claimed.has(row.id),
  );
}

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
  const found = answering(minted, owed.planting, ground.held, claimed);
  if (found.length > 1) {
    logFailure(PLANTING_NOT_CAUGHT_UP, ACCOUNT_HOLDS_ALIKE);
    return null;
  }
  return (
    found[0]?.id ?? (await writePlanting(steps.addPlanting, minted, owed.planting, ground.crops))
  );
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
