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
import { NO_MEASUREMENT } from '../../model/measured-cells';
import { logFailure, reasonOf } from '../../model/log';
import type { MintingRpcAnswer } from './rpc-answer';
import type { SpaceAccountIdSteps } from '../../account/space-account-ids';

export type GardenWriteOutcome =
  | {
      readonly kind: 'written';
      readonly minted: MintedGarden | null;
    }
  | { readonly kind: 'not-written'; readonly reason: string };

export type CreateGardenCall = (garden: NewGarden) => PromiseLike<MintingRpcAnswer>;

export type AddSpaceCall = (space: NewSpace) => PromiseLike<MintingRpcAnswer>;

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
    return notWritten(reasonOf(thrown));
  }
}

interface SpaceToWrite {
  readonly space: GardenSpace;
  readonly location: string;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

async function writeSpace(call: AddSpaceCall, toWrite: SpaceToWrite): Promise<GardenWriteOutcome> {
  try {
    const { data, error } = await call(
      newSpace({ location_id: toWrite.location, space: toWrite.space, crops: toWrite.crops }),
    );
    if (error !== null) return notWritten(error.message);
    return { kind: 'written', minted: mintedFrom(data) };
  } catch (thrown) {
    return notWritten(reasonOf(thrown));
  }
}

const GARDEN_NOT_WRITTEN = 'the garden did not reach the account';

function notWritten(reason: string): GardenWriteOutcome {
  logFailure(GARDEN_NOT_WRITTEN, reason);
  return { kind: 'not-written', reason };
}

export function mintedIn(outcome: GardenWriteOutcome): MintedGarden | null {
  return outcome.kind === 'written' ? outcome.minted : null;
}

export interface SpaceOrGardenSteps extends Pick<SpaceAccountIdSteps, 'remember'> {
  readonly createGarden: CreateGardenCall;
  readonly addSpace: AddSpaceCall;
}

export interface SpaceOrGardenToWrite extends Omit<GardenToWrite, 'cell'> {
  readonly place: string | null;
  readonly cell: ClimateCell | null;
}

async function spaceOrGardenWritten(
  steps: SpaceOrGardenSteps,
  request: SpaceOrGardenToWrite,
): Promise<GardenWriteOutcome> {
  const { space, place, cell, crops } = request;
  if (place !== null) return await writeSpace(steps.addSpace, { space, location: place, crops });
  if (cell === null) return notWritten(NO_MEASUREMENT);
  return await writeGarden(steps.createGarden, {
    space,
    cell,
    crops,
    timeInvestment: request.timeInvestment,
    firstGarden: request.firstGarden,
  });
}

/**
 * Writes the space into the account's place, or as a new garden when `place` is null, and
 * remembers the account ids it minted. With no place and no measured cell, nothing is written.
 * Posts once and never retries: a retried timeout gives the gardener two beds.
 */
export async function writeSpaceOrGarden(
  steps: SpaceOrGardenSteps,
  request: SpaceOrGardenToWrite,
): Promise<GardenWriteOutcome> {
  const written = await spaceOrGardenWritten(steps, request);
  const minted = mintedIn(written);
  if (minted !== null) await steps.remember(request.space.id, minted);
  return written;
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
    return { kind: 'failed', reason: reasonOf(thrown) };
  }
  return { kind: 'finished', write: await steps.publish() };
}
