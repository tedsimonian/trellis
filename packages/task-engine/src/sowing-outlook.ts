import {
  addDays,
  calendarOf,
  canHoldAFinalPosition,
  DAYS_PER_WEEK,
  endOfLastDay,
  fromDayOfYear,
  lastDayHasPassed,
  SOIL_TEMPERATURE_GATE_C,
  WARM_SOIL_TEMPERATURE_C,
  type ClimateCell,
  type ContainerKind,
  type GrowingPlace,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import {
  indoorSowWindow,
  seasonYearFor,
  type SeasonQuery,
  sowWindowsWhereItGrows,
} from './dates.js';
import { reachesTheGround } from './planting-out.js';
import { sowDirectFields, sowIndoorFields } from './sowing-confidence.js';

export type SowingOutlook =
  | {
      readonly kind: 'available';
      readonly opens: Date | null;
      readonly closes: Date | null;
      readonly indoors: SowingSpan | null;
      readonly outdoors: SowingSpan | null;
    }
  | { readonly kind: 'silenced' }
  | {
      readonly kind: 'shut';
      readonly on: Date;
    }
  | {
      readonly kind: 'soil_warms_too_late';
      /** Null where the soil never gets warm enough. */
      readonly warms_on: Date | null;
    }
  | { readonly kind: 'needs_outdoors' }
  | { readonly kind: 'never_reaches_the_ground' };

export interface SowingSpan {
  readonly opens: Date;
  readonly closes: Date;
}

/** Empty means no container has been answered yet, which decisions/0016 reads as a space that can hold one. */
export type SowingContainers = readonly { readonly kind: ContainerKind }[];

export type WayBlocked =
  | 'no_final_position_here'
  | 'never_reaches_the_ground'
  | 'figures_are_missing'
  | 'soil_warms_too_late';

export interface SowingWay {
  readonly opens: Date;
  readonly closes: Date;
  readonly blocked: WayBlocked | null;
  readonly underCover: boolean;
}

function directWays(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  place: GrowingPlace,
): readonly SowingWay[] {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || !crop.sowing.propagation_methods.includes('direct_sow')) return [];
  return sowWindowsWhereItGrows({ crop, climate, place, weeks }, year).map((window) => ({
    opens: window.opens,
    closes: window.closes,
    blocked:
      silencingField(crop, sowDirectFields(crop, window)) === null ? null : 'figures_are_missing',
    underCover: false,
  }));
}

function indoorWay(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  place: GrowingPlace,
): SowingWay | null {
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window = indoorSowWindow({ crop, climate, place }, year);
  if (window === null) return null;
  return {
    opens: window.opens,
    closes: window.closes,
    blocked: silencingField(crop, sowIndoorFields(window)) === null ? null : 'figures_are_missing',
    underCover: true,
  };
}

/** When the soil a crop waits for is usually warm enough. `warms_on` is null where it never is. */
interface SoilWarmth {
  readonly warms_on: Date | null;
  readonly sowing_days_needed: number;
}

const ONE_SOWING_DAY = 1;

const WARM_SOIL_SOWING_DAYS = DAYS_PER_WEEK;

const SOIL_NEVER_WARMS: SoilWarmth = { warms_on: null, sowing_days_needed: WARM_SOIL_SOWING_DAYS };

/** A crop that wants soil at the warm line waits for the warm soil day, is held where that soil never warms, and falls back to the ten-degree day only where nobody has worked the warm soil out: decisions/0120. */
function usualSoilWarmth(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): SoilWarmth | null {
  if (!needsWarmSoil(crop, place)) return null;
  if (germinationMinimum(crop) < WARM_SOIL_TEMPERATURE_C) {
    return soilWarmthOn(climate.soil_temp_10c_day_of_year, year, ONE_SOWING_DAY);
  }
  return warmLineSoilWarmth(climate, year);
}

function warmLineSoilWarmth(climate: ClimateCell, year: number): SoilWarmth | null {
  if (climate.warm_soil_never === true) return SOIL_NEVER_WARMS;
  if (climate.warm_soil_day_of_year === null) {
    return soilWarmthOn(climate.soil_temp_10c_day_of_year, year, ONE_SOWING_DAY);
  }
  return soilWarmthOn(climate.warm_soil_day_of_year, year, WARM_SOIL_SOWING_DAYS);
}

function soilWarmthOn(day: number | null, year: number, daysNeeded: number): SoilWarmth | null {
  return day === null
    ? null
    : { warms_on: fromDayOfYear(year, day), sowing_days_needed: daysNeeded };
}

function germinationMinimum(crop: CropRecord): number {
  return crop.sowing.soil_temp_germination_min_c ?? Number.NEGATIVE_INFINITY;
}

function needsWarmSoil(crop: CropRecord, place: GrowingPlace): boolean {
  return calendarOf(place) === 'outdoor' && germinationMinimum(crop) >= SOIL_TEMPERATURE_GATE_C;
}

function soilWarmsAfter(way: SowingWay, warmth: SoilWarmth | null, at: Date): boolean {
  if (warmth === null || lastDayHasPassed(way.closes, at)) return false;
  return (
    warmth.warms_on === null || warmsTooLateIn(way, warmth.warms_on, warmth.sowing_days_needed)
  );
}

function warmsTooLateIn(way: SowingWay, warmsOn: Date, sowingDaysNeeded: number): boolean {
  if (warmsOn.getTime() <= way.opens.getTime()) return false;
  return addDays(warmsOn, sowingDaysNeeded).getTime() > endOfLastDay(way.closes).getTime();
}

function blockedHere(
  crop: CropRecord,
  way: SowingWay,
  place: GrowingPlace,
  containers: SowingContainers,
  warmth: SoilWarmth | null,
  at: Date,
): WayBlocked | null {
  if (way.underCover) return reachesTheGround(crop, place) ? null : 'never_reaches_the_ground';
  return blockedOutdoors(way, containers, warmth, at);
}

function blockedOutdoors(
  way: SowingWay,
  containers: SowingContainers,
  warmth: SoilWarmth | null,
  at: Date,
): WayBlocked | null {
  if (!canHoldAFinalPosition(containers)) return 'no_final_position_here';
  return way.blocked === null && soilWarmsAfter(way, warmth, at) ? 'soil_warms_too_late' : null;
}

export function sowingWaysFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
  containers: SowingContainers = [],
): readonly SowingWay[] {
  const year = seasonYearFor({ crop, climate, place }, at);
  const indoor = indoorWay(crop, climate, year, place);
  const stated =
    indoor === null
      ? directWays(crop, climate, year, place)
      : [...directWays(crop, climate, year, place), indoor];
  const warmth = usualSoilWarmth(crop, climate, place, year);
  return stated.map((way) => {
    const here = blockedHere(crop, way, place, containers, warmth, at);
    return here === null ? way : { ...way, blocked: here };
  });
}

function latestOf(ways: readonly SowingWay[]): SowingWay | null {
  let latest: SowingWay | null = null;
  for (const way of ways) {
    if (latest === null || way.closes.getTime() > latest.closes.getTime()) latest = way;
  }
  return latest;
}

function earliestOpening(ways: readonly SowingWay[]): Date | null {
  const days = ways.map((way) => way.opens.getTime());
  return days.length === 0 ? null : new Date(Math.min(...days));
}

function lastDayTaken(ways: readonly SowingWay[]): Date | null {
  const last = latestOf(ways);
  return last === null ? null : last.closes;
}

function spanOf(ways: readonly SowingWay[]): SowingSpan | null {
  const opens = earliestOpening(ways);
  const closes = lastDayTaken(ways);
  return opens === null || closes === null ? null : { opens, closes };
}

function whileSomethingIsAhead(ahead: readonly SowingWay[], at: Date): SowingOutlook {
  const real = ahead.filter((way) => way.blocked === null);
  const opens = earliestOpening(real);
  if (opens === null) return { kind: 'silenced' };
  return {
    kind: 'available',
    opens: opens.getTime() > at.getTime() ? opens : null,
    closes: lastDayTaken(real),
    indoors: spanOf(real.filter((way) => way.underCover)),
    outdoors: spanOf(real.filter((way) => !way.underCover)),
  };
}

export function sowingOutlookFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
  containers: SowingContainers = [],
): SowingOutlook {
  const stated = sowingWaysFor(crop, climate, at, place, containers);
  if (stated.length === 0)
    return { kind: 'available', opens: null, closes: null, indoors: null, outdoors: null };

  const here = stated.filter((way) => way.blocked !== 'no_final_position_here');
  if (here.length === 0) return { kind: 'needs_outdoors' };

  const ways = here.filter((way) => way.blocked !== 'never_reaches_the_ground');
  if (ways.length === 0) return { kind: 'never_reaches_the_ground' };
  return outlookWithSoil(ways, { crop, climate, place }, at);
}

function outlookWithSoil(ways: readonly SowingWay[], query: SeasonQuery, at: Date): SowingOutlook {
  const rest = ways.filter((way) => way.blocked !== 'soil_warms_too_late');
  const warmth = usualSoilWarmth(query.crop, query.climate, query.place, seasonYearFor(query, at));
  if (warmth === null || rest.length === ways.length || rest.some((way) => way.blocked === null))
    return outlookAmong(rest, at);
  return { kind: 'soil_warms_too_late', warms_on: warmth.warms_on };
}

function outlookAmong(ways: readonly SowingWay[], at: Date): SowingOutlook {
  const ahead = ways.filter((way) => !lastDayHasPassed(way.closes, at));
  if (ahead.length > 0) return whileSomethingIsAhead(ahead, at);

  const last = latestOf(ways.filter((way) => way.blocked === null));
  return last === null ? { kind: 'silenced' } : { kind: 'shut', on: last.closes };
}
