import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf } from '../model/calendar';
import {
  addStanding,
  NO_PLANTS_STANDING,
  plantsStanding,
  type PlantsStanding,
} from '../model/plant-count';
import { useContainerWidth } from '../layout/use-width';

import { useAnswerLog } from '../store/answer-log';
import { useClock } from '../device/use-clock';
import { useSeason } from '../store/season';
import { gardenOf } from './garden';
import { gardenScreenModel, type GardenScreenModel } from './garden-screen-model';

export interface GardenHandle {
  readonly screen: GardenScreenModel | null;
  readonly plants: PlantsStanding;
  readonly openIndex: () => void;
  readonly find: (typed: string) => void;
}

export function useGarden(units: UnitPreferences, openSpaceId: string | null): GardenHandle {
  const SEASON = useSeason();
  const GARDEN = gardenOf(SEASON);
  const PLANTS = GARDEN.spaces.reduce(
    (total, space) => addStanding(total, plantsStanding(space.plantings)),
    NO_PLANTS_STANDING,
  );
  const clock = useClock();
  const today = deviceDateOf(clock);
  const trackWidth = useContainerWidth();

  const log = useAnswerLog().shown;
  const [atIndex, setAtIndex] = useState(false);
  const [finding, setFinding] = useState('');

  const screen =
    log === null
      ? null
      : gardenScreenModel({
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
  };
}
