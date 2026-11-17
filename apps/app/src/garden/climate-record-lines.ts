import type { CalendarDay, ClimateCell } from '@trellis/domain';

import { dateOfDayOfYear, dayAndMonth } from '../model/calendar';

import { frostDatesLine, seasonLengthLine } from './setup/onboarding-copy';

export interface ClimateRecordLines {
  readonly heading: string;
  readonly body: string | null;
}

export function climateRecordLines(
  climate: ClimateCell,
  today: CalendarDay,
  more = '',
): ClimateRecordLines {
  const lastFrost = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  const firstFrost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  const season = `${seasonLengthLine(climate.growing_season_days)}${more}`;
  if (lastFrost === null || firstFrost === null) return { heading: season, body: null };
  return {
    heading: frostDatesLine(dayAndMonth(lastFrost), dayAndMonth(firstFrost)),
    body: season,
  };
}
