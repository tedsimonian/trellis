import type { ReadinessMark, UnitPreferences } from '@trellis/domain';

import { useSeason, useSeasonStore } from '../store/season';
import { gardenOf, spaceNamed } from './garden';
import { setupScreen, type SetupScreenModel } from './space-setup';

export interface SetupHandle {
  readonly setup: SetupScreenModel | null;
  readonly mark: (plantingId: string, mark: ReadinessMark) => void;
}

export function useSetup(spaceId: string, units: UnitPreferences): SetupHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const space = spaceNamed(garden, spaceId);

  return {
    setup: space === null ? null : setupScreen(space, garden.crops, units),
    mark: (plantingId: string, mark: ReadinessMark) => {
      store.setSupplyMark(spaceId, plantingId, 'container', mark);
    },
  };
}
