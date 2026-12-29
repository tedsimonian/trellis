import {
  type CalendarDay,
  calendarDay,
  type ClimateCell,
  FIRST_DAY_OF_THE_YEAR,
  type FrostDateSpread,
  LAST_DAY_OF_A_COMMON_YEAR,
} from '@trellis/domain';

import { cellAt, MINNEAPOLIS, SAMPLE_GARDEN } from '../sample-journal.js';
import type { StoredGarden } from '../stored-garden.js';
import type { FrostReach } from './promise.js';

const SEOUL = { latitude: 37.57, longitude: 126.98 };

export interface Scene {
  readonly garden: StoredGarden;
  readonly climate: ClimateCell;
  readonly reach: FrostReach;
}

export interface GardenChange {
  readonly name: string;
  readonly make: (scene: Scene) => Scene;
}

interface Grown {
  readonly id: string;
  readonly plant: 'sweetcorn' | 'bush-bean';
  readonly in: 'bed' | 'pot' | 'sill';
  readonly added: string;
}

function plantingFor({
  id,
  plant,
  in: container,
  added,
}: Grown): StoredGarden['plantings'][number] {
  return {
    id,
    space_id: container === 'sill' ? 'kitchen' : 'garden',
    container_id: container,
    plant_id: plant,
    catalogue_version: '1',
    started_as: 'young_plant',
    added_on: calendarDay(added),
  };
}

/** Sets a garden whose plants outside are all tender and out of doors for the walk's nights. */
export function sceneWith(grown: readonly Grown[]): Scene {
  return {
    garden: { ...SAMPLE_GARDEN, plantings: grown.map(plantingFor), tasks: [] },
    climate: cellAt(MINNEAPOLIS),
    reach: {
      tenderPlantsOutside: new Set(
        grown.filter((plant) => plant.in !== 'sill').map((plant) => plant.id),
      ),
      placeHasFrost: true,
    },
  };
}

function withoutPlant(plant: string, { garden, ...scene }: Scene): Scene {
  const left = new Set([...scene.reach.tenderPlantsOutside].filter((id) => id !== plant));
  return {
    ...scene,
    garden: { ...garden, plantings: garden.plantings.filter(({ id }) => id !== plant) },
    reach: { ...scene.reach, tenderPlantsOutside: left },
  };
}

export function plantRemoved(plant: string): GardenChange {
  return { name: `${plant} is taken out`, make: (scene) => withoutPlant(plant, scene) };
}

export function plantTakenIndoors(plant: string): GardenChange {
  return {
    name: `${plant} is moved indoors`,
    make: (scene) => {
      const moved = withoutPlant(plant, scene);
      const plantings = scene.garden.plantings.map((planting) =>
        planting.id === plant
          ? { ...planting, space_id: 'kitchen', container_id: 'sill' }
          : planting,
      );
      return { ...moved, garden: { ...moved.garden, plantings } };
    },
  };
}

export const GARDEN_MOVED: GardenChange = {
  name: 'the garden moves to Seoul',
  make: (scene) => ({
    ...scene,
    garden: { ...scene.garden, ...SEOUL, country_code: 'KR', timezone: 'Asia/Seoul' },
    climate: cellAt(SEOUL),
  }),
};

function neverFreezes(climate: ClimateCell): ClimateCell {
  const always = (day: number): FrostDateSpread => ({
    ...climate.last_spring_frost,
    p10_day_of_year: day,
    p50_day_of_year: day,
    p90_day_of_year: day,
  });
  return {
    ...climate,
    last_spring_frost: always(FIRST_DAY_OF_THE_YEAR),
    first_autumn_frost: always(LAST_DAY_OF_A_COMMON_YEAR),
  };
}

export const PLACE_TURNS_FROST_FREE: GardenChange = {
  name: 'the climate record is replaced by one with no frost',
  make: (scene) => ({
    ...scene,
    climate: neverFreezes(scene.climate),
    reach: { ...scene.reach, placeHasFrost: false },
  }),
};

export function placeKey({ garden, reach }: Scene): string {
  return `${String(garden.latitude)},${String(garden.longitude)},${String(reach.placeHasFrost)}`;
}

export function nightsFrom(...nights: readonly string[]): readonly CalendarDay[] {
  return nights.map(calendarDay);
}
