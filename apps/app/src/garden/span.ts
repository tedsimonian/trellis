import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  clampToUnitInterval,
  type ClimateCell,
  differenceInDays,
  type Exposure,
  facesTheOutdoorNight,
  fromDayOfYear,
  type UnitInterval,
} from '@trellis/domain';
import { dateFromLastFrost, nextSowWindow, seasonYearFor } from '@trellis/task-engine';

export interface SeasonSpan {
  readonly start: UnitInterval;
  readonly length: UnitInterval;
  readonly overruns: boolean;
}

function goesInOn(crop: CropRecord, climate: ClimateCell, year: number): Date | null {
  const offset =
    crop.sowing.sow_outdoor_weeks_relative_to_last_frost ??
    crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(climate, year, offset.min, crop.suitability.frost_tolerance);
}

function nextGoesInOn(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): Date | null {
  const opens = nextOpeningFor(crop, climate, at, exposure);
  if (opens === null) return null;
  return opens.getTime() > at.getTime() ? opens : at;
}

function nextOpeningFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): Date | null {
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined)
    return goesInOn(crop, climate, seasonYearFor(crop, climate, at, exposure));
  return nextSowWindow(crop, climate, at, outdoor, exposure)?.opens ?? null;
}

export type ShortlistOpening = Date | 'any_time' | null;

// Whether a space with no frost has a season to show: decisions/0039.
export function shortlistOpensOn(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): ShortlistOpening {
  if (!facesTheOutdoorNight(exposure)) return 'any_time';
  const days = crops
    .map((crop) => nextGoesInOn(crop, climate, at, exposure))
    .filter((day): day is Date => day !== null);
  const earliest = Math.min(...days.map((day) => day.getTime()));
  return days.length === 0 ? null : new Date(earliest);
}

export function seasonSpanFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): SeasonSpan | null {
  if (!facesTheOutdoorNight(exposure)) return null;
  const goesIn = nextGoesInOn(crop, climate, at, exposure);
  if (goesIn === null) return null;
  const year = seasonYearFor(crop, climate, at, 'outdoor');
  const opens = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const season = climate.growing_season_days;
  const ready = addDays(goesIn, crop.sowing.days_to_maturity.max);
  const start = clampToUnitInterval(differenceInDays(opens, goesIn) / season);
  const finish = differenceInDays(opens, ready) / season;
  return {
    start,
    length: clampToUnitInterval(Math.min(1 - start, finish - start)),
    overruns: finish > 1,
  };
}
