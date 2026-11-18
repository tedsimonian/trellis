import type { GardenSpace } from '@trellis/domain';
import { useState } from 'react';

import { useClock } from '../device/use-clock';
import { deviceDateOf } from '../model/calendar';
import { forecastFor } from '../season/season-for';
import { useSeasonStore } from '../store/season';
import { namesOf, type ChosenPlants } from './add-planting';
import { nowhereToPutAnyLine, plantsAddedLine } from './copy';
import { containerStoodIn } from './naming';
import { COULD_NOT_FINISH } from './setup/onboarding-copy';
import { SPACE_ACCOUNT_ID_STEPS } from '../account/account-id-store';
import type { WritePhase } from './write-phase';
import { postPlanting } from './writes/post-planting';
import { publishPlantings } from './writes/publish-planting';

export interface SaveChosenInput {
  readonly space: GardenSpace;
  readonly cellKey: string;
  readonly onFinished: (plantingId: string, added: string) => void;
}

export interface SaveChosen {
  readonly phase: WritePhase;
  readonly save: (chosen: ChosenPlants) => Promise<void>;
  readonly backToAsking: () => void;
  readonly failureGone: () => void;
}

function addedLine(space: GardenSpace, chosen: ChosenPlants): string {
  const names = chosen.plantings.map(
    (planting) => chosen.crops.get(planting.crop_slug)?.common_name ?? '',
  );
  const containers = chosen.plantings.map(
    (planting) => containerStoodIn(space, planting.container_id) ?? '',
  );
  return plantsAddedLine(names, [...new Set(containers)]);
}

async function publishChosen(
  space: GardenSpace,
  cellKey: string,
  chosen: ChosenPlants,
): Promise<void> {
  await publishPlantings(
    { ...SPACE_ACCOUNT_ID_STEPS, addPlanting: postPlanting },
    { space, cellKey, plantings: chosen.plantings, crops: chosen.crops },
  );
}

export function useSaveChosen({ space, cellKey, onFinished }: SaveChosenInput): SaveChosen {
  const [phase, setPhase] = useState<WritePhase>({ kind: 'asking' });
  const store = useSeasonStore();
  const clock = useClock();

  const save = async (chosen: ChosenPlants): Promise<void> => {
    if (chosen.plantings.length === 0) {
      setPhase({ kind: 'failed', message: nowhereToPutAnyLine(namesOf(chosen.unplaced)) });
      return;
    }
    setPhase({ kind: 'working' });
    try {
      const forecast = await forecastFor(space.location, clock);
      store.addPlanting({ spaceId: space.id, ...chosen, forecast }, deviceDateOf(clock));
      const first = chosen.plantings[0];
      if (first !== undefined) onFinished(first.id, addedLine(space, chosen));
    } catch {
      setPhase({ kind: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    await publishChosen(space, cellKey, chosen);
  };

  return {
    phase,
    save,
    backToAsking: () => {
      setPhase({ kind: 'asking' });
    },
    failureGone: () => {
      setPhase((current) => (current.kind === 'failed' ? { kind: 'asking' } : current));
    },
  };
}
