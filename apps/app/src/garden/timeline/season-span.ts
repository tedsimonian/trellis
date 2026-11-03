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
import {
  averageLastFrost,
  daysFromPlantingOutToHarvest,
  daysFromSowingToHarvest,
  growingSeasonDays,
  seasonYearFor,
  type StartingRoute,
} from '@trellis/task-engine';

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

interface RowStart {
  readonly route: StartingRoute;
  readonly on: Date;
}

function rowStartOf(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): RowStart | null {
  const plan = startPlanFor(crop, { climate, place, at, soilTemperatureC: null });
  return plan === null ? null : { route: plan.route, on: plan.opens ?? at };
}

function daysToLastPick(crop: CropRecord, route: StartingRoute): number {
  const toHarvest =
    route === 'bought_plants' ? daysFromPlantingOutToHarvest(crop) : daysFromSowingToHarvest(crop);
  return (toHarvest ?? crop.sowing.days_to_maturity.max) + crop.harvest.harvest_window_days.max;
}

export interface SeasonAxis {
  readonly start: Date;
  readonly end: Date;
}

function seasonEndFor(crop: CropRecord, climate: ClimateCell, at: Date, place: GrowingPlace): Date {
  const calendar = calendarOf(place);
  const lastFrost = averageLastFrost(
    climate,
    calendar,
    seasonYearFor({ crop, climate, place }, at),
  );
  return addDays(lastFrost, growingSeasonDays(climate, calendar));
}

export function seasonAxisOf(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): SeasonAxis | null {
  const starts: number[] = [];
  const ends: number[] = [];
  for (const crop of crops) {
    const row = rowStartOf(crop, climate, at, place);
    if (row === null) continue;
    starts.push(row.on.getTime());
    ends.push(seasonEndFor(crop, climate, at, place).getTime());
  }
  if (starts.length === 0) return null;
  return { start: new Date(Math.min(...starts)), end: new Date(Math.max(...ends)) };
}

// Whether a space with no frost has a season to show: decisions/0039, decisions/0042.
export function shortlistOpensOn(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): ShortlistOpening {
  if (!keepsAnOutdoorSeason(place)) return 'any_time';
  return seasonAxisOf(crops, climate, at, place)?.start ?? null;
}

const MARK_ROOM = 0.1;

function monthName(date: Date): string {
  return MONTH_SHORT_NAMES[date.getUTCMonth()] ?? '';
}

export function monthMarks(opens: Date, season: number): readonly MonthMark[] {
  const every: MonthMark[] = [];
  for (let month = opens.getUTCMonth() + 1; ; month += 1) {
    const first = new Date(Date.UTC(opens.getUTCFullYear(), month, 1));
    const at = differenceInDays(opens, first) / season;
    if (at > 1 - MARK_ROOM) break;
    every.push({ name: monthName(first), at: clampToUnitInterval(at) });
  }
  const stride = Math.max(1, Math.ceil((every.length * MARK_ROOM) / (1 - MARK_ROOM)));
  const marks = every.filter((_, index) => index % stride === 0);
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
  axis: SeasonAxis | null,
): SeasonSpan | null {
  if (axis === null || !keepsAnOutdoorSeason(place)) return null;
  const row = rowStartOf(crop, climate, at, place);
  if (row === null) return null;
  const from = axis.start;
  const axisDays = Math.max(differenceInDays(from, axis.end), 1);
  const goesIn = row.on;
  const lastPick = addDays(goesIn, daysToLastPick(crop, row.route));
  const start = clampToUnitInterval(differenceInDays(from, goesIn) / axisDays);
  const finish = differenceInDays(from, lastPick) / axisDays;
  return {
    months: monthMarks(from, axisDays),
    start,
    length: clampToUnitInterval(Math.min(1 - start, finish - start)),
    overruns: finish > 1,
  };
}
