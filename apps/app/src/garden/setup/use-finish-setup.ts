import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  type ClimateCell,
  type GardenSpace,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';
import { useRef, type Dispatch } from 'react';

import { recordAnalytics } from '../../analytics/use-analytics';
import { logFailure } from '../../model/log';
import { now } from '../../device/clock';
import { useClock } from '../../device/use-clock';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { placeFor } from '../../model/account-id-ledger';
import { deviceDateOf, type DeviceInstant } from '../../model/calendar';
import type { ContainerPlan, OnboardingAnswers } from '../../model/onboarding-answers';
import type { FlowKind } from '../../model/steps';
import { forecastFor, plannedSeason } from '../../season/season-for';
import { wireOf } from '../../season/wire';
import { useSeasonStoreIfAny, type SeasonHandle } from '../../store/season';
import { catalogueCropsFor } from '../shortlist/catalogue';
import { isComplete, spaceFrom, type CompletedAnswers } from './space-from-answers';
import { readAccountIds, rememberSpace } from '../../account/account-id-store';
import { readMeasuredCell } from '../../store/measured-cell-store';
import { mintOneAtATime } from '../writes/mint-one-at-a-time';
import { postGarden, postSpace } from '../../backend/garden';
import {
  finishGarden,
  writeSpaceOrGarden,
  type GardenWriteOutcome,
  type SpaceOrGardenSteps,
  type SpaceOrGardenToWrite,
} from '../writes/publish-garden';
import { COULD_NOT_FINISH } from './onboarding-copy';
import type { OnboardingAction } from './onboarding-reducer';
import { clearSetupDraft } from './setup-draft-store';
import { unusedSpaceId } from './unused-space-id';

const GARDEN_NOT_PLANNED = 'the garden could not be planned';

const GARDEN_WRITE_STEPS: SpaceOrGardenSteps = {
  createGarden: postGarden,
  addSpace: postSpace,
  remember: rememberSpace,
};

export interface FinishSetupOptions {
  readonly kind: FlowKind;
  readonly answers: OnboardingAnswers;
  readonly plans: readonly ContainerPlan[];
  readonly units: UnitPreferences;
  readonly gardenCell: string | null;
  readonly dispatch: Dispatch<OnboardingAction>;
  readonly onFinished: (() => void) | undefined;
  readonly onGardenFinished: ((chosen: TimeInvestment, written: boolean) => void) | undefined;
}

interface SpaceToBuild {
  readonly answers: CompletedAnswers;
  readonly plans: readonly ContainerPlan[];
  readonly units: UnitPreferences;
  readonly spaces: readonly GardenSpace[];
  readonly at: Date;
}

interface SpaceToSave {
  readonly kind: FlowKind;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly answers: CompletedAnswers;
  readonly at: DeviceInstant;
}

function builtSpace(input: SpaceToBuild): GardenSpace | null {
  const { answers, plans, units, spaces, at } = input;
  try {
    return spaceFrom({
      id: unusedSpaceId(
        now(),
        spaces.map((space) => space.id),
      ),
      answers,
      plans,
      units,
      takenNames: spaces.map((space) => space.name),
      plannedOn: formatIsoDate(at),
      catalogue: CROP_CATALOGUE,
    });
  } catch {
    return null;
  }
}

function plantedCrops(space: GardenSpace): ReadonlyMap<string, CropRecord> {
  return catalogueCropsFor(space.plantings.map((planting) => planting.crop_slug));
}

async function startSeason(store: SeasonHandle | null, setup: SpaceToSave): Promise<void> {
  const { space, crops, answers, at } = setup;
  const forecast = await forecastFor(answers.place.location, at);
  const season = plannedSeason({
    spaces: [space],
    crops,
    forecast,
    climate: answers.place.climate,
    timeInvestment: answers.timeInvestment,
    today: deviceDateOf(at),
  });
  if (store === null) throw new Error('A garden cannot be planted before an account holds it.');
  store.replaceSeason(wireOf({ spaces: [space], crops, planned: season }));
}

async function addAnotherSpace(
  store: SeasonHandle | null,
  setup: SpaceToSave,
  onFinished: (() => void) | undefined,
): Promise<void> {
  const { space, crops, answers, at } = setup;
  const forecast = await forecastFor(answers.place.location, at);
  if (store === null) throw new Error('A space cannot be added before an account holds it.');
  store.addSpace({ space, crops, forecast }, deviceDateOf(at));
  onFinished?.();
}

function keepOnPhone(
  store: SeasonHandle | null,
  setup: SpaceToSave,
  onFinished: (() => void) | undefined,
): Promise<void> {
  return setup.kind === 'another-space'
    ? addAnotherSpace(store, setup, onFinished)
    : startSeason(store, setup);
}

async function measuredCell(setup: SpaceToSave): Promise<ClimateCell | null> {
  const { climate } = setup.answers.place;
  return setup.kind === 'another-space' ? await readMeasuredCell(climate.cell_key) : climate;
}

async function gardenToWrite(
  setup: SpaceToSave,
  gardenCell: string | null,
): Promise<SpaceOrGardenToWrite> {
  const { kind, space, crops, answers } = setup;
  const joinsThePlace = kind === 'another-space' && answers.place.climate.cell_key === gardenCell;
  const place = joinsThePlace ? placeFor(await readAccountIds()) : null;
  return {
    space,
    place,
    cell: place === null ? await measuredCell(setup) : null,
    crops,
    timeInvestment: answers.timeInvestment,
    firstGarden: kind === 'first-garden',
  };
}

function publishSpace(setup: SpaceToSave, gardenCell: string | null): Promise<GardenWriteOutcome> {
  return mintOneAtATime(async () =>
    writeSpaceOrGarden(GARDEN_WRITE_STEPS, await gardenToWrite(setup, gardenCell)),
  );
}

export function useFinishSetup(options: FinishSetupOptions): () => void {
  const { kind, answers, plans, units, gardenCell, dispatch, onFinished, onGardenFinished } =
    options;
  const writing = useRef(false);
  const clock = useClock();
  const store = useSeasonStoreIfAny();
  const spaces = store?.season?.spaces ?? [];

  const writeFailed = (): void => {
    writing.current = false;
    dispatch({ type: 'failed', message: COULD_NOT_FINISH, cause: 'other' });
  };

  const finishWith = async (setup: SpaceToSave): Promise<void> => {
    const outcome = await finishGarden({
      saveOnPhone: async () => keepOnPhone(store, setup, onFinished),
      publish: async () => publishSpace(setup, gardenCell),
    });
    if (outcome.kind === 'failed') {
      logFailure(GARDEN_NOT_PLANNED, outcome.reason);
      writeFailed();
      return;
    }
    onGardenFinished?.(setup.answers.timeInvestment, outcome.write.kind === 'written');
    if (kind === 'first-garden') await clearSetupDraft();
    recordAnalytics({ name: 'setting.up.finished', flow: kind });
  };

  return () => {
    if (writing.current || !isComplete(answers, plans)) return;
    writing.current = true;
    dispatch({ type: 'working', on: { kind: 'other' } });
    const space = builtSpace({ answers, plans, units, spaces, at: clock });
    if (space === null) writeFailed();
    else void finishWith({ kind, space, crops: plantedCrops(space), answers, at: clock });
  };
}
