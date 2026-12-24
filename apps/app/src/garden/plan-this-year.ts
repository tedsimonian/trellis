import {
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  type GardenSpace,
  isResting,
  parseIsoDate,
  type Planting,
  seasonYearOfDay,
} from '@trellis/domain';
import {
  endOfTheGrowingSeason,
  frostCalendarAt,
  planningOpensOn,
  seasonYearOf,
} from '@trellis/task-engine';

import { CHOOSE_PLANTS, chooseWhatToGrowIn, PLAN_THIS_YEAR } from './copy';
import type { Garden } from './garden';

export interface PlanYearCall {
  readonly spaceId: string;
  readonly heading: string;
  readonly label: string;
  readonly caption: string;
}

function planningClosesOn(climate: ClimateCell, space: GardenSpace, year: number): CalendarDay {
  return formatIsoDate(endOfTheGrowingSeason(frostCalendarAt(climate, space), year));
}

function endedInAnEarlierYear(climate: ClimateCell, planting: Planting, year: number): boolean {
  return (
    (planting.status === 'harvested' || planting.status === 'failed') &&
    seasonYearOf(climate, planting) < year
  );
}

function plannedFor(climate: ClimateCell, planting: Planting, year: number): boolean {
  return seasonYearOf(climate, planting) === year;
}

function inPlanningSeason(space: GardenSpace, climate: ClimateCell, today: CalendarDay): boolean {
  const year = seasonYearOfDay(climate, parseIsoDate(today));
  return (
    today >= planningOpensOn(climate, space, year) &&
    today <= planningClosesOn(climate, space, year)
  );
}

function needsPlanning(space: GardenSpace, climate: ClimateCell, today: CalendarDay): boolean {
  const year = seasonYearOfDay(climate, parseIsoDate(today));
  if (isResting(space) || !inPlanningSeason(space, climate, today)) return false;
  if (space.plantings.some((planting) => plannedFor(climate, planting, year))) return false;
  return space.plantings.some((planting) => endedInAnEarlierYear(climate, planting, year));
}

export function planYearCall(garden: Garden, today: CalendarDay): PlanYearCall | null {
  const space = garden.spaces.find((candidate) => needsPlanning(candidate, garden.climate, today));
  if (space === undefined) return null;
  return {
    spaceId: space.id,
    heading: PLAN_THIS_YEAR,
    label: CHOOSE_PLANTS,
    caption: chooseWhatToGrowIn(space.name),
  };
}
