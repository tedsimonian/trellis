import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  newGarden,
  newSpace,
  type MintedGarden,
  type NewGarden,
  type NewSpace,
} from '@trellis/db/garden-write';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { mintedFrom } from '../../model/account-id-ledger';
import { logFailure } from '../../crash/log';

export type GardenWriteOutcome =
  | {
      readonly kind: 'written';
      readonly minted: MintedGarden | null;
    }
  | { readonly kind: 'not-written'; readonly reason: string };

export type CreateGardenCall = (garden: NewGarden) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export type AddSpaceCall = (space: NewSpace) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export interface GardenToWrite {
  readonly space: GardenSpace;
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeInvestment: TimeInvestment | null;
  readonly firstGarden: boolean;
}

function weekOf(garden: GardenToWrite): { readonly timeInvestment?: TimeInvestment } {
  return garden.firstGarden && garden.timeInvestment !== null
    ? { timeInvestment: garden.timeInvestment }
    : {};
}

export async function writeGarden(
  call: CreateGardenCall,
  garden: GardenToWrite,
): Promise<GardenWriteOutcome> {
  const { space, cell, crops } = garden;
  try {
    const { data, error } = await call(newGarden({ space, cell, crops, ...weekOf(garden) }));
    if (error !== null) return notWritten(error.message);
    return { kind: 'written', minted: mintedFrom(data) };
  } catch (thrown) {
    return notWritten(reasonFrom(thrown));
  }
}

export interface SpaceToWrite {
  readonly space: GardenSpace;
  readonly location: string;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

export async function writeSpace(
  call: AddSpaceCall,
  toWrite: SpaceToWrite,
): Promise<GardenWriteOutcome> {
  try {
    const { data, error } = await call(
      newSpace({ location_id: toWrite.location, space: toWrite.space, crops: toWrite.crops }),
    );
    if (error !== null) return notWritten(error.message);
    return { kind: 'written', minted: mintedFrom(data) };
  } catch (thrown) {
    return notWritten(reasonFrom(thrown));
  }
}

const GARDEN_NOT_WRITTEN = 'the garden did not reach the account';

export function notWritten(reason: string): GardenWriteOutcome {
  logFailure(GARDEN_NOT_WRITTEN, reason);
  return { kind: 'not-written', reason };
}

export function mintedIn(outcome: GardenWriteOutcome): MintedGarden | null {
  return outcome.kind === 'written' ? outcome.minted : null;
}

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

export interface FinishSteps {
  readonly saveOnPhone: () => Promise<void>;
  readonly publish: () => Promise<GardenWriteOutcome>;
}

export type FinishOutcome =
  | { readonly kind: 'finished'; readonly write: GardenWriteOutcome }
  | { readonly kind: 'failed'; readonly reason: string };

export async function finishGarden(steps: FinishSteps): Promise<FinishOutcome> {
  try {
    await steps.saveOnPhone();
  } catch (thrown) {
    return { kind: 'failed', reason: reasonFrom(thrown) };
  }
  return { kind: 'finished', write: await steps.publish() };
}
