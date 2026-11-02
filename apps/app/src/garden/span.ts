import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  calendarOf,
  clampToUnitInterval,
  type ClimateCell,
  differenceInDays,
  type GrowingPlace,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  MONTH_SHORT_NAMES,
  type UnitInterval,
} from '@trellis/domain';
import {
  averageLastFrost,
  dateFromLastFrost,
  growingSeasonDays,
  indoorSowWindow,
  nextSowWindow,
  seasonYearFor,
} from '@trellis/task-engine';

export interface MonthMark {
  readonly name: string;
  readonly at: UnitInterval;
}

export interface SeasonSpan {
  readonly months: readonly MonthMark[];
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
    return goesInOn(crop, climate, place, seasonYearFor({ crop, climate, place }, at));
  return nextSowWindow({ crop, climate, place, weeks: outdoor }, at)?.opens ?? null;
}

export interface StartPlan {
  readonly how: 'sow_outside' | 'start_indoors' | 'plant_out';
  readonly on: Date;
}

export function startPlanFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): StartPlan | null {
  const query = { crop, climate, place };
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor !== undefined) {
    const window = nextSowWindow({ ...query, weeks: outdoor }, at);
    return window === null ? null : { how: 'sow_outside', on: window.opens };
  }
  const indoor = indoorSowWindow(query, seasonYearFor(query, at));
  if (indoor !== null && !lastDayHasPassed(indoor.closes, at)) {
    return { how: 'start_indoors', on: indoor.opens };
  }
  const plantOut = goesInOn(crop, climate, place, seasonYearFor(query, at));
  return plantOut === null ? null : { how: 'plant_out', on: plantOut };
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

const MARK_ROOM = 0.1;

function monthName(date: Date): string {
  return MONTH_SHORT_NAMES[date.getUTCMonth()] ?? '';
}

export function monthMarks(opens: Date, season: number): readonly MonthMark[] {
  const marks: MonthMark[] = [];
  for (let month = opens.getUTCMonth() + 1; ; month += 1) {
    const first = new Date(Date.UTC(opens.getUTCFullYear(), month, 1));
    const at = differenceInDays(opens, first) / season;
    if (at > 1 - MARK_ROOM) break;
    marks.push({ name: monthName(first), at: clampToUnitInterval(at) });
  }
  const next = marks[0];
  return next === undefined || next.at >= MARK_ROOM
    ? [{ name: monthName(opens), at: clampToUnitInterval(0) }, ...marks]
    : marks;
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
  const opens = averageLastFrost(climate, calendar, seasonYearFor({ crop, climate, place }, at));
  const season = growingSeasonDays(climate, calendar);
  const ready = addDays(goesIn, crop.sowing.days_to_maturity.max);
  const start = clampToUnitInterval(differenceInDays(opens, goesIn) / season);
  const finish = differenceInDays(opens, ready) / season;
  return {
    months: monthMarks(opens, season),
    start,
    length: clampToUnitInterval(Math.min(1 - start, finish - start)),
    overruns: finish > 1,
  };
}
