import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf } from '../model/calendar';
import { plantCount } from '../model/plant-count';
import { useContainerWidth } from '../layout/use-width';

import { useRecord } from '../store/answers';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore } from '../store/season';
import { gardenOf } from './garden';
import { gardenScreen, type GardenScreen } from './screen';

export interface GardenHandle {
  readonly screen: GardenScreen | null;
  readonly plants: number;
  readonly openIndex: () => void;
  readonly find: (typed: string) => void;
  readonly startAgain: (spaceId: string) => void;
}

export function useGarden(units: UnitPreferences, openSpaceId: string | null): GardenHandle {
  const SEASON = useSeason();
  const GARDEN = gardenOf(SEASON);
  const PLANTS = GARDEN.spaces.reduce((total, space) => total + plantCount(space.plantings), 0);
  const clock = useClock();
  const today = deviceDateOf(clock);
  const trackWidth = useContainerWidth();

  const store = useSeasonStore();
  const log = useRecord().log;
  const [atIndex, setAtIndex] = useState(false);
  const [finding, setFinding] = useState('');

  const screen =
    log === null
      ? null
      : gardenScreen({
          garden: GARDEN,
          season: SEASON,
          today,
          clock,
          units,
          openSpaceId,
          atIndex,
          log,
          trackWidth,
          finding,
        });

  return {
    screen,
    plants: PLANTS,
    openIndex: () => {
      setAtIndex(true);
    },
    find: (typed: string) => {
      setFinding(typed);
    },
    startAgain: (spaceId: string) => {
      store.rest(spaceId, null, today);
    },
  };
}
