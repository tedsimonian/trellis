import type { CalendarDay, ClimateCell } from '@trellis/domain';

import { dateOfDayOfYear, dayAndMonth } from '../model/calendar';

import { frostDatesLine, seasonLengthLine } from './onboarding-copy';

export function recordLine(climate: ClimateCell, today: CalendarDay): string {
  const lastFrost = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  const firstFrost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  const dates =
    lastFrost === null || firstFrost === null
      ? ''
      : `${frostDatesLine(dayAndMonth(lastFrost), dayAndMonth(firstFrost))} `;
  return `${dates}${seasonLengthLine(climate.growing_season_days)}`;
}
