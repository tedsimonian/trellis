import type { CropRecord } from '@trellis/crop-schema/pure';
import { parseIsoDate, type CalendarDay, type Planting } from '@trellis/domain';

function plantingAgeYears(planting: Planting, on: CalendarDay): number {
  const started = planting.started_on ?? planting.stage_entered_on;
  return parseIsoDate(on).getUTCFullYear() - parseIsoDate(started).getUTCFullYear() + 1;
}

/**
 * Reports whether the planting has reached the first year a harvest may be taken. A crop with no
 * perennial group may be harvested in the year it was planted.
 */
export function harvestYearHasCome(crop: CropRecord, planting: Planting, on: CalendarDay): boolean {
  const wait = crop.perennial?.years_to_first_harvest.min;
  if (wait === undefined) return true;
  return plantingAgeYears(planting, on) >= wait;
}
