import {
  addDays,
  type CalendarDay,
  type ForecastDay,
  formatIsoDate,
  FROST_THRESHOLD_C,
  nightWasAnswered,
  parseIsoDate,
} from '@trellis/domain';
import type { RecordedNight } from '@trellis/task-engine';

export type ColdNight = RecordedNight;

const DAYS_UNTIL_A_NIGHT_IS_OVER = 2;

/**
 * Picks the frosty nights out of the days just past. Last night is left out, because until its
 * morning ends its low is still a forecast and not a record.
 */
export function coldNightsOver(
  pastDays: readonly ForecastDay[],
  today: CalendarDay,
): readonly ColdNight[] {
  const lastOver = formatIsoDate(addDays(parseIsoDate(today), -DAYS_UNTIL_A_NIGHT_IS_OVER));
  return pastDays
    .filter((day) => day.date <= lastOver)
    .filter(nightWasAnswered)
    .map((day) => ({ evening: day.date, low_c: day.night_ahead.temperature_min_c }))
    .filter((night) => night.low_c <= FROST_THRESHOLD_C);
}
