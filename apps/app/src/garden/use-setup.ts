import type { ReadinessMark, UnitPreferences } from '@trellis/domain';

import { useSeason, useSeasonStore } from '../store/season';
import { gardenOf, spaceNamed } from './garden';
import { nextMark } from './marks';
import { setupScreen, type SetupScreen } from './setup';

export interface SetupHandle {
  readonly setup: SetupScreen | null;
  readonly mark: (plantingId: string, current: ReadinessMark) => void;
}

export function useSetup(spaceId: string, units: UnitPreferences): SetupHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const space = spaceNamed(garden, spaceId);

  return {
    setup: space === null ? null : setupScreen(space, garden.crops, units),
    mark: (plantingId: string, current: ReadinessMark) => {
      store.setSupplyMark(spaceId, plantingId, 'container', nextMark(current));
    },
  };
}
