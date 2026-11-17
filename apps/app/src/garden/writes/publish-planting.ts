import type { CropRecord } from '@trellis/crop-schema/pure';
import { newPlanting, type MintedGarden, type NewPlantingInSpace } from '@trellis/db/garden-write';
import type { GardenSpace, Planting } from '@trellis/domain';

import {
  plantingAccountIdFor,
  plantingAccountIdFrom,
  plantingTarget,
  withPlantingAccountIds,
} from '../../model/account-id-ledger';
import { mintOneAtATime } from './mint-one-at-a-time';
import { mintedForSpace, type SpaceAccountIdSteps } from './space-account-ids';

export type PlantingWriteOutcome =
  | { readonly kind: 'written'; readonly count: number }
  | { readonly kind: 'not-written'; readonly reason: string; readonly count: number };

export type AddPlantingCall = (planting: NewPlantingInSpace) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export interface PlantingWriteSteps extends SpaceAccountIdSteps {
  readonly addPlanting: AddPlantingCall;
}

export interface PlantingsToWrite {
  readonly space: GardenSpace;
  readonly cellKey: string;
  readonly plantings: readonly Planting[];
  readonly crops: ReadonlyMap<string, CropRecord>;
}

const NO_SPACE_ACCOUNT_ID = 'the database holds no space this one can be recognised as';

const NO_CONTAINER_ACCOUNT_ID = 'the database holds no container this plant can stand in';

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

export function documentFor(
  minted: MintedGarden,
  planting: Planting,
  crops: ReadonlyMap<string, CropRecord>,
): NewPlantingInSpace | null {
  const target = plantingTarget(minted, planting);
  const record = crops.get(planting.crop_slug);
  if (target === null || record === undefined) return null;
  return newPlanting({ ...target, planting, record });
}

interface SentPlantings {
  readonly outcome: PlantingWriteOutcome;
  readonly named: ReadonlyMap<string, string>;
}

function refused(reason: string, count: number): PlantingWriteOutcome {
  return { kind: 'not-written', reason, count };
}

function nameOne(named: Map<string, string>, plantingId: string, answer: unknown): void {
  const minted = plantingAccountIdFrom(answer);
  if (minted !== null) named.set(plantingId, minted);
}

function unnamed(minted: MintedGarden, plantings: readonly Planting[]): readonly Planting[] {
  return plantings.filter((planting) => plantingAccountIdFor(minted, planting.id) === null);
}

async function sendEach(
  call: AddPlantingCall,
  minted: MintedGarden,
  garden: PlantingsToWrite,
): Promise<SentPlantings> {
  const named = new Map<string, string>();
  let count = 0;
  for (const planting of unnamed(minted, garden.plantings)) {
    const document = documentFor(minted, planting, garden.crops);
    if (document === null) return { outcome: refused(NO_CONTAINER_ACCOUNT_ID, count), named };
    const answer = await call(document);
    if (answer.error !== null) return { outcome: refused(answer.error.message, count), named };
    nameOne(named, planting.id, answer.data);
    count += 1;
  }
  return { outcome: { kind: 'written', count }, named };
}

async function rememberNamed(
  steps: PlantingWriteSteps,
  spaceId: string,
  minted: MintedGarden,
  sent: SentPlantings,
): Promise<void> {
  if (sent.named.size === 0) return;
  await steps.remember(spaceId, withPlantingAccountIds(minted, Object.fromEntries(sent.named)));
}

async function publishing(
  steps: PlantingWriteSteps,
  garden: PlantingsToWrite,
): Promise<PlantingWriteOutcome> {
  try {
    const minted = await mintedForSpace(steps, garden.space, garden.cellKey);
    if (minted === null) return refused(NO_SPACE_ACCOUNT_ID, 0);
    const sent = await sendEach(steps.addPlanting, minted, garden);
    await rememberNamed(steps, garden.space.id, minted, sent);
    return sent.outcome;
  } catch (thrown) {
    return refused(reasonFrom(thrown), 0);
  }
}

export function publishPlantings(
  steps: PlantingWriteSteps,
  garden: PlantingsToWrite,
): Promise<PlantingWriteOutcome> {
  return mintOneAtATime(() => publishing(steps, garden));
}
