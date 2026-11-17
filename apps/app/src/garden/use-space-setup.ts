import type { ReadinessMark, UnitPreferences } from '@trellis/domain';

import { useSeason, useSeasonStore } from '../store/season';
import { gardenOf, spaceNamed } from './garden';
import { setupScreenModel, type SetupScreenModel } from './space-setup';

export interface SetupHandle {
  readonly setup: SetupScreenModel | null;
  readonly mark: (plantingIds: readonly string[], mark: ReadinessMark) => void;
}

export function useSetup(spaceId: string, units: UnitPreferences): SetupHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const space = spaceNamed(garden, spaceId);

  return {
    setup: space === null ? null : setupScreenModel(space, garden.crops, units),
    mark: (plantingIds: readonly string[], mark: ReadinessMark) => {
      for (const plantingId of plantingIds) {
        store.setSupplyMark({ spaceId, plantingId }, 'container', mark);
      }
    },
  };
}
