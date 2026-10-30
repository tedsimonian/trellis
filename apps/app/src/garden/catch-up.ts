import type { CropRecord } from '@trellis/crop-schema/pure';
import type { MintedGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace, TimeInvestment } from '@trellis/domain';

import { logFailure } from '../crash/log';
import {
  mintedIn,
  writeGarden,
  writeSpace,
  type AddSpaceCall,
  type CreateGardenCall,
  type GardenToWrite,
  type GardenWriteOutcome,
} from './publish';

import type { AccountNames, GardenIdentities } from '../model/identities';
import { NO_MEASUREMENT } from '../model/measured-cells';
import { heldSpacesFrom, type HeldSpace } from './link-space';
import { catchUpPlantings, type PlantingCatchUpSteps } from './catch-up-plantings';
import {
  catchUpPlan,
  outstandingSpaces,
  owedPlantings,
  spaceNamingFor,
  type CatchUpPlan,
} from './account-naming';
import { mintOneAtATime } from './minting';
import type { ReadSpacesCall } from './space-identity';

export interface CatchUpSteps extends PlantingCatchUpSteps {
  readonly readIdentities: () => PromiseLike<GardenIdentities>;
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

function weekOf(timeInvestment: TimeInvestment | null): Pick<GardenToWrite, 'timeInvestment'> {
  return timeInvestment === null ? {} : { timeInvestment };
}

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
    ...weekOf(garden.timeInvestment),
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
  plan: CatchUpPlan<GardenSpace>,
  place: string | null,
): Promise<Settled> {
  const found = spaceNamingFor(space, plan);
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
  plan: CatchUpPlan<GardenSpace>,
): Promise<CatchUpOutcome> {
  const filed: Record<SpaceOutcome, string[]> = {
    written: [],
    linked: [],
    waiting: [...plan.alike],
  };
  let place = plan.place;
  for (const space of plan.tryable) {
    const settled = await settleOne(steps, garden, space, plan, place);
    filed[settled.outcome].push(space.id);
    place = settled.place;
  }
  return filed;
}

async function catchUpSpaces(
  steps: CatchUpSteps,
  garden: MeasuredGarden,
  outstanding: readonly GardenSpace[],
  identities: GardenIdentities,
  held: readonly HeldSpace[],
): Promise<CatchUpOutcome> {
  if (outstanding.length === 0) return NOTHING;
  const plan = catchUpPlan(
    outstanding,
    identities,
    held,
    garden.cell.cell_key,
    await steps.readAccountNames(),
  );
  if (plan.alike.length > 0) logFailure(GARDEN_NOT_CAUGHT_UP, HANDSET_HOLDS_ALIKE);
  return await settleEach(steps, garden, plan);
}

async function heldNow(steps: CatchUpSteps): Promise<readonly HeldSpace[]> {
  const { data, error } = await steps.readSpaces();
  if (error !== null) throw new Error(error.message);
  return heldSpacesFrom(data);
}

async function runCatchUp(steps: CatchUpSteps, garden: MeasuredGarden): Promise<CatchUpOutcome> {
  const identities = await steps.readIdentities();
  const outstanding = outstandingSpaces(garden.spaces, identities);
  if (outstanding.length === 0 && owedPlantings(garden.spaces, identities).length === 0) {
    return NOTHING;
  }
  const held = await heldNow(steps);
  const sent = held.length === 0 ? garden : { ...garden, timeInvestment: null };
  const filed = await catchUpSpaces(steps, sent, outstanding, identities, held);
  await catchUpPlantings(steps, garden.spaces, { held, crops: garden.crops });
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
