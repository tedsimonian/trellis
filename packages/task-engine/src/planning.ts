import {
  addDays,
  frostRegimeOf,
  type CalendarDay,
  type ClimateCell,
  DAYS_PER_WEEK,
  formatIsoDate,
  type GardenSpace,
} from '@trellis/domain';

import { averageLastFrost } from './frost-anchor.js';

const WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS = 10;

export function planningOpensOn(
  climate: ClimateCell,
  space: GardenSpace,
  year: number,
): CalendarDay {
  const lastFrost = averageLastFrost(climate, frostRegimeOf(space), year);
  return formatIsoDate(
    addDays(lastFrost, -WEEKS_BEFORE_THE_LAST_FROST_PLANNING_OPENS * DAYS_PER_WEEK),
  );
}
