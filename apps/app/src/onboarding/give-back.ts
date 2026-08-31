import type { ClimateCell } from '@trellis/domain';

import { dateOfDayOfYear, dayAndMonth } from '../day/calendar';

import { frostDatesLine, seasonLengthLine } from './copy';

/**
 * What a climate record says, in the two sentences the give-back hands back.
 *
 * Step 1c of setting up and the give-back on `screens-your-city.html` state the
 * same three facts about a place the gardener has just found: the two median
 * frost dates placed into the year being lived through, and how long the season
 * between them is. `screens-your-city.html` settles that changing a city is
 * "the location question this product already asks" and that "nothing about
 * finding a city is drawn twice", so the sentence under the zone is written
 * once here rather than assembled on each screen.
 *
 * **A percentile that will not place into a date is left out rather than
 * guessed at**, which is the rule `you/place.ts` keeps for the same figures: the
 * season length still stands on its own, because it is a count of days rather
 * than a day of the year.
 */

/**
 * The body of the zone card, for a place that has just been found.
 *
 * @param climate - The guarded cell behind that place.
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @returns The sentence, or sentences, inside the card.
 */
export function recordLine(climate: ClimateCell, today: string): string {
  const lastFrost = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  const firstFrost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  const dates =
    lastFrost === null || firstFrost === null
      ? ''
      : `${frostDatesLine(dayAndMonth(lastFrost), dayAndMonth(firstFrost))} `;
  return `${dates}${seasonLengthLine(climate.growing_season_days)}`;
}
