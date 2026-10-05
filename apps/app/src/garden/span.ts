import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  calendarOf,
  clampToUnitInterval,
  type ClimateCell,
  differenceInDays,
  type GrowingPlace,
  keepsAnOutdoorSeason,
  type UnitInterval,
} from '@trellis/domain';
import {
  averageLastFrost,
  dateFromLastFrost,
  growingSeasonDays,
  nextSowWindow,
  seasonYearFor,
} from '@trellis/task-engine';

export interface SeasonSpan {
  readonly start: UnitInterval;
  readonly length: UnitInterval;
  readonly overruns: boolean;
}

function goesInOn(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): Date | null {
  const offset =
    crop.sowing.sow_outdoor_weeks_relative_to_last_frost ??
    crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(
    climate,
    calendarOf(place),
    year,
    offset.min,
    crop.suitability.frost_tolerance,
  );
}

function nextGoesInOn(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): Date | null {
  const opens = nextOpeningFor(crop, climate, at, place);
  if (opens === null) return null;
  return opens.getTime() > at.getTime() ? opens : at;
}

function nextOpeningFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): Date | null {
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined)
    return goesInOn(crop, climate, place, seasonYearFor(crop, climate, at, place));
  return nextSowWindow(crop, climate, at, outdoor, place)?.opens ?? null;
}

export type ShortlistOpening = Date | 'any_time' | null;

// Whether a space with no frost has a season to show: decisions/0039, decisions/0042.
export function shortlistOpensOn(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): ShortlistOpening {
  if (!keepsAnOutdoorSeason(place)) return 'any_time';
  const days = crops
    .map((crop) => nextGoesInOn(crop, climate, at, place))
    .filter((day): day is Date => day !== null);
  const earliest = Math.min(...days.map((day) => day.getTime()));
  return days.length === 0 ? null : new Date(earliest);
}

export function seasonSpanFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): SeasonSpan | null {
  if (!keepsAnOutdoorSeason(place)) return null;
  const goesIn = nextGoesInOn(crop, climate, at, place);
  if (goesIn === null) return null;
  const calendar = calendarOf(place);
  const opens = averageLastFrost(climate, calendar, seasonYearFor(crop, climate, at, place));
  const season = growingSeasonDays(climate, calendar);
  const ready = addDays(goesIn, crop.sowing.days_to_maturity.max);
  const start = clampToUnitInterval(differenceInDays(opens, goesIn) / season);
  const finish = differenceInDays(opens, ready) / season;
  return {
    start,
    length: clampToUnitInterval(Math.min(1 - start, finish - start)),
    overruns: finish > 1,
  };
}
