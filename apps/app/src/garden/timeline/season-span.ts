import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  calendarOf,
  clampToUnitInterval,
  type ClimateCell,
  differenceInDays,
  type GrowingPlace,
  keepsAnOutdoorSeason,
  MONTH_SHORT_NAMES,
  type UnitInterval,
} from '@trellis/domain';
import { averageLastFrost, growingSeasonDays, seasonYearFor } from '@trellis/task-engine';

import { startPlanFor } from '../setup/starting-route';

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

export type ShortlistOpening = Date | 'any_time' | null;

export function rowStartOf(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): Date | null {
  const plan = startPlanFor(crop, { climate, place, at, soilTemperatureC: null });
  return plan === null ? null : (plan.opens ?? at);
}

export function earliestStartOf(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): Date | null {
  const days = crops
    .map((crop) => rowStartOf(crop, climate, at, place))
    .filter((day): day is Date => day !== null);
  return days.length === 0 ? null : new Date(Math.min(...days.map((day) => day.getTime())));
}

// Whether a space with no frost has a season to show: decisions/0039, decisions/0042.
export function shortlistOpensOn(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): ShortlistOpening {
  if (!keepsAnOutdoorSeason(place)) return 'any_time';
  return earliestStartOf(crops, climate, at, place);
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
  axisStart: Date | null,
): SeasonSpan | null {
  if (!keepsAnOutdoorSeason(place)) return null;
  const goesIn = rowStartOf(crop, climate, at, place);
  if (goesIn === null) return null;
  const calendar = calendarOf(place);
  const lastFrost = averageLastFrost(
    climate,
    calendar,
    seasonYearFor({ crop, climate, place }, at),
  );
  const axisEnd = addDays(lastFrost, growingSeasonDays(climate, calendar));
  const from = axisStart !== null && axisStart.getTime() < goesIn.getTime() ? axisStart : goesIn;
  const axisDays = Math.max(differenceInDays(from, axisEnd), 1);
  const lastPick = addDays(
    goesIn,
    crop.sowing.days_to_maturity.max + crop.harvest.harvest_window_days.max,
  );
  const start = clampToUnitInterval(differenceInDays(from, goesIn) / axisDays);
  const finish = differenceInDays(from, lastPick) / axisDays;
  return {
    months: monthMarks(from, axisDays),
    start,
    length: clampToUnitInterval(Math.min(1 - start, finish - start)),
    overruns: finish > 1,
  };
}
