import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { logFailure, reasonOf } from '../../model/log';
import { mintedIn, writeSpaceOrGarden, type SpaceOrGardenSteps } from '../writes/publish-garden';

import type { AccountIds } from '../../model/account-id-ledger';
import { NO_MEASUREMENT } from '../../model/measured-cells';
import { readAccountSpaces } from '../../account/link-space';
import { catchUpPlantings, type PlantingCatchUpSteps } from './catch-up-plantings';
import {
  catchUpBatch,
  outstandingSpaces,
  owedPlantings,
  spaceNamingFor,
  type AccountView,
  type CatchUpBatch,
} from '../../account/account-naming';
import { mintOneAtATime } from '../writes/mint-one-at-a-time';
import type { SpaceAccountIdSteps } from '../../account/space-account-ids';

export type CatchUpSteps = SpaceAccountIdSteps & PlantingCatchUpSteps & SpaceOrGardenSteps;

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

interface CatchUpRun {
  readonly steps: CatchUpSteps;
  readonly garden: MeasuredGarden;
  readonly batch: CatchUpBatch<GardenSpace>;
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

async function mintOne(
  run: CatchUpRun,
  space: GardenSpace,
  place: string | null,
): Promise<Settled> {
  const { garden } = run;
  const written = await writeSpaceOrGarden(run.steps, {
    space,
    place,
    cell: garden.cell,
    crops: garden.crops,
    timeInvestment: garden.timeInvestment,
    firstGarden: garden.firstGarden,
  });
  return {
    outcome: written.kind === 'written' ? 'written' : 'waiting',
    place: placeAfter(mintedIn(written), place),
  };
}

async function settleOne(
  run: CatchUpRun,
  space: GardenSpace,
  place: string | null,
): Promise<Settled> {
  const found = spaceNamingFor(space, run.batch);
  if (found.kind === 'alike') {
    logFailure(GARDEN_NOT_CAUGHT_UP, ACCOUNT_HOLDS_ALIKE);
    return { outcome: 'waiting', place };
  }
  if (found.kind === 'linked') {
    await run.steps.remember(space.id, found.minted);
    return { outcome: 'linked', place: placeAfter(found.minted, place) };
  }
  return await mintOne(run, space, place);
}

async function settleEach(run: CatchUpRun): Promise<CatchUpOutcome> {
  const { batch } = run;
  const filed: Record<SpaceOutcome, string[]> = {
    written: [],
    linked: [],
    waiting: [...batch.alike],
  };
  let place = batch.place;
  for (const space of batch.tryable) {
    const settled = await settleOne(run, space, place);
    filed[settled.outcome].push(space.id);
    place = settled.place;
  }
  return filed;
}

function owesNothing(spaces: readonly GardenSpace[], accountIds: AccountIds): boolean {
  return (
    outstandingSpaces(spaces, accountIds).length === 0 &&
    owedPlantings(spaces, accountIds).length === 0
  );
}

async function catchUpSpaces(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  account: Pick<AccountView, 'accountIds' | 'accountRows'>,
): Promise<CatchUpOutcome> {
  const outstanding = outstandingSpaces(garden.spaces, account.accountIds);
  if (outstanding.length === 0) return NOTHING;
  const batch = catchUpBatch(outstanding, {
    ...account,
    names: await steps.readAccountNames(),
    cellKey: garden.cell.cell_key,
  });
  if (batch.alike.length > 0) logFailure(GARDEN_NOT_CAUGHT_UP, HANDSET_HOLDS_ALIKE);
  return await settleEach({ steps, garden, batch });
}

async function runCatchUp(
  steps: CatchUpSteps,
  garden: Omit<MeasuredGarden, 'firstGarden'>,
): Promise<CatchUpOutcome> {
  const accountIds = await steps.readAccountIds();
  if (owesNothing(garden.spaces, accountIds)) return NOTHING;
  const accountRows = await readAccountSpaces(steps.readSpaces);
  const measured = { ...garden, firstGarden: accountRows.length === 0 };
  const filed = await catchUpSpaces(steps, measured, { accountIds, accountRows });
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
      logFailure(GARDEN_NOT_CAUGHT_UP, reasonOf(thrown));
      return NOTHING;
    }
  });
}
