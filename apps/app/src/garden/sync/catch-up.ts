import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { logFailure } from '../../crash/log';
import {
  mintedIn,
  writeGarden,
  writeSpace,
  type AddSpaceCall,
  type CreateGardenCall,
  type GardenWriteOutcome,
} from '../writes/publish-garden';

import type { AccountNames, AccountIds } from '../../model/account-id-ledger';
import { NO_MEASUREMENT } from '../../model/measured-cells';
import { accountSpaceRowsFrom, type AccountSpaceRow } from './link-space';
import { catchUpPlantings, type PlantingCatchUpSteps } from './catch-up-plantings';
import {
  catchUpBatch,
  outstandingSpaces,
  owedPlantings,
  spaceNamingFor,
  type CatchUpBatch,
} from './account-naming';
import { mintOneAtATime } from '../writes/mint-one-at-a-time';
import type { ReadSpacesCall } from '../writes/space-account-ids';

export interface CatchUpSteps extends PlantingCatchUpSteps {
  readonly readAccountIds: () => PromiseLike<AccountIds>;
  readonly readSpaces: ReadSpacesCall;
  readonly createGarden: CreateGardenCall;
  readonly addSpace: AddSpaceCall;
  readonly remember: (spaceId: string, minted: MintedGarden) => PromiseLike<void>;
  readonly readAccountNames: () => PromiseLike<AccountNames>;
}

export interface GardenToCatchUp {
  readonly spaces: readonly GardenSpace[];
  readonly cell: ClimateCell | null;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeInvestment: TimeInvestment | null;
}

interface MeasuredGarden extends GardenToCatchUp {
  readonly cell: ClimateCell;
  readonly firstGarden: boolean;
}

export interface CatchUpOutcome {
  readonly written: readonly string[];
  readonly linked: readonly string[];
  readonly waiting: readonly string[];
}

type SpaceOutcome = keyof CatchUpOutcome;

const NOTHING: CatchUpOutcome = { written: [], linked: [], waiting: [] };

const GARDEN_NOT_CAUGHT_UP = 'a garden on this handset could not be caught up';

const ACCOUNT_HOLDS_ALIKE = 'the account holds more than one space this one answers to';

const HANDSET_HOLDS_ALIKE = 'this handset holds two spaces that answer to the same description';

interface Settled {
  readonly outcome: SpaceOutcome;
  readonly place: string | null;
}

function placeAfter(minted: MintedGarden | null, place: string | null): string | null {
  return minted?.location ?? place;
}

async function handOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  place: string | null,
): Promise<GardenWriteOutcome> {
  if (place !== null) {
    return await writeSpace(steps.addSpace, { space, location: place, crops: garden.crops });
  }
  return await writeGarden(steps.createGarden, {
    space,
    cell: garden.cell,
    crops: garden.crops,
    timeInvestment: garden.timeInvestment,
    firstGarden: garden.firstGarden,
  });
}

async function mintOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  place: string | null,
): Promise<Settled> {
  const written = await handOne(steps, garden, space, place);
  const minted = mintedIn(written);
  if (minted !== null) await steps.remember(space.id, minted);
  return {
    outcome: written.kind === 'written' ? 'written' : 'waiting',
    place: placeAfter(minted, place),
  };
}

async function settleOne(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  space: GardenSpace,
  batch: CatchUpBatch<GardenSpace>,
  place: string | null,
): Promise<Settled> {
  const found = spaceNamingFor(space, batch);
  if (found.kind === 'alike') {
    logFailure(GARDEN_NOT_CAUGHT_UP, ACCOUNT_HOLDS_ALIKE);
    return { outcome: 'waiting', place };
  }
  if (found.kind === 'linked') {
    await steps.remember(space.id, found.minted);
    return { outcome: 'linked', place: placeAfter(found.minted, place) };
  }
  return await mintOne(steps, garden, space, place);
}

async function settleEach(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  batch: CatchUpBatch<GardenSpace>,
): Promise<CatchUpOutcome> {
  const filed: Record<SpaceOutcome, string[]> = {
    written: [],
    linked: [],
    waiting: [...batch.alike],
  };
  let place = batch.place;
  for (const space of batch.tryable) {
    const settled = await settleOne(steps, garden, space, batch, place);
    filed[settled.outcome].push(space.id);
    place = settled.place;
  }
  return filed;
}

async function catchUpSpaces(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  outstanding: readonly GardenSpace[],
  accountIds: AccountIds,
  accountRows: readonly AccountSpaceRow[],
): Promise<CatchUpOutcome> {
  if (outstanding.length === 0) return NOTHING;
  const batch = catchUpBatch(
    outstanding,
    accountIds,
    accountRows,
    garden.cell.cell_key,
    await steps.readAccountNames(),
  );
  if (batch.alike.length > 0) logFailure(GARDEN_NOT_CAUGHT_UP, HANDSET_HOLDS_ALIKE);
  return await settleEach(steps, garden, batch);
}

async function readAccountSpaceRows(steps: CatchUpSteps): Promise<readonly AccountSpaceRow[]> {
  const { data, error } = await steps.readSpaces();
  if (error !== null) throw new Error(error.message);
  return accountSpaceRowsFrom(data);
}

async function runCatchUp(
  steps: CatchUpSteps,
  garden: Omit<MeasuredGarden, 'firstGarden'>,
): Promise<CatchUpOutcome> {
  const accountIds = await steps.readAccountIds();
  const outstanding = outstandingSpaces(garden.spaces, accountIds);
  if (outstanding.length === 0 && owedPlantings(garden.spaces, accountIds).length === 0) {
    return NOTHING;
  }
  const accountRows = await readAccountSpaceRows(steps);
  const measured = { ...garden, firstGarden: accountRows.length === 0 };
  const filed = await catchUpSpaces(steps, measured, outstanding, accountIds, accountRows);
  await catchUpPlantings(steps, garden.spaces, { accountRows, crops: garden.crops });
  return filed;
}

export function catchUpGarden(
  steps: CatchUpSteps,
  garden: GardenToCatchUp,
): Promise<CatchUpOutcome> {
  return mintOneAtATime(async () => {
    const { cell } = garden;
    if (cell === null) {
      logFailure(GARDEN_NOT_CAUGHT_UP, NO_MEASUREMENT);
      return NOTHING;
    }
    try {
      return await runCatchUp(steps, { ...garden, cell });
    } catch (thrown) {
      logFailure(GARDEN_NOT_CAUGHT_UP, thrown instanceof Error ? thrown.message : String(thrown));
      return NOTHING;
    }
  });
}
