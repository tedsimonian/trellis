import {
  addDays,
  calendarOf,
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  type GardenSpace,
  isResting,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';
import { averageLastFrost, endOfTheGrowingSeason, seasonYearOf } from '@trellis/task-engine';

import { CHOOSE_PLANTS, chooseWhatToGrowIn, PLAN_THIS_YEAR } from './copy';
import type { Garden } from './garden';

const WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS = 10;

const DAYS_IN_A_WEEK = 7;

export interface PlanYearCall {
  readonly spaceId: string;
  readonly heading: string;
  readonly label: string;
  readonly caption: string;
}

function planningOpensOn(climate: ClimateCell, space: GardenSpace, year: number): CalendarDay {
  const lastFrost = averageLastFrost(climate, calendarOf(space), year);
  return formatIsoDate(
    addDays(lastFrost, -WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS * DAYS_IN_A_WEEK),
  );
}

function planningClosesOn(climate: ClimateCell, space: GardenSpace, year: number): CalendarDay {
  return formatIsoDate(endOfTheGrowingSeason(climate, calendarOf(space), year));
}

function endedInAnEarlierYear(planting: Planting, year: number): boolean {
  return (
    (planting.status === 'harvested' || planting.status === 'failed') &&
    seasonYearOf(planting) < year
  );
}

function plannedFor(planting: Planting, year: number): boolean {
  return (
    (planting.status === 'active' || planting.status === 'planned') &&
    seasonYearOf(planting) === year
  );
}

function inPlanningSeason(space: GardenSpace, climate: ClimateCell, today: CalendarDay): boolean {
  const year = parseIsoDate(today).getUTCFullYear();
  return (
    today >= planningOpensOn(climate, space, year) &&
    today <= planningClosesOn(climate, space, year)
  );
}

function needsPlanning(space: GardenSpace, climate: ClimateCell, today: CalendarDay): boolean {
  const year = parseIsoDate(today).getUTCFullYear();
  if (isResting(space) || !inPlanningSeason(space, climate, today)) return false;
  if (space.plantings.some((planting) => plannedFor(planting, year))) return false;
  return space.plantings.some((planting) => endedInAnEarlierYear(planting, year));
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
