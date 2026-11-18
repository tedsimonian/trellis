import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  DAYS_PER_WEEK,
  formatIsoDate,
  type GardenSpace,
} from '@trellis/domain';

import { averageLastFrost, frostCalendarAt } from './frost/frost-anchor.js';

const WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS = 10;

export function planningOpensOn(
  climate: ClimateCell,
  space: GardenSpace,
  year: number,
): CalendarDay {
  const lastFrost = averageLastFrost(frostCalendarAt(climate, space), year);
  return formatIsoDate(
    addDays(lastFrost, -WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS * DAYS_PER_WEEK),
  );
}
