import {
  calendarOf,
  canHoldAFinalPosition,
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
      readonly warms_on: Date;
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

/** A crop that wants soil at the warm line waits for the warm soil day, and falls back to the ten-degree day where that day is not stored. Either holds the seed card only where the soil it names comes after the window closes: decisions/0115. */
function usualSoilWarmDay(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): Date | null {
  const day = soilDayFor(crop, climate);
  return day === null || !needsWarmSoil(crop, place) ? null : fromDayOfYear(year, day);
}

function soilDayFor(crop: CropRecord, climate: ClimateCell): number | null {
  const minimum = crop.sowing.soil_temp_germination_min_c;
  const wantsWarmLine = minimum !== undefined && minimum >= WARM_SOIL_TEMPERATURE_C;
  return wantsWarmLine
    ? (climate.warm_soil_day_of_year ?? climate.soil_temp_10c_day_of_year)
    : climate.soil_temp_10c_day_of_year;
}

function needsWarmSoil(crop: CropRecord, place: GrowingPlace): boolean {
  const minimum = crop.sowing.soil_temp_germination_min_c;
  return (
    calendarOf(place) === 'outdoor' && minimum !== undefined && minimum >= SOIL_TEMPERATURE_GATE_C
  );
}

function soilWarmsAfter(way: SowingWay, warmDay: Date | null, at: Date): boolean {
  return (
    warmDay !== null &&
    warmDay.getTime() > way.closes.getTime() &&
    !lastDayHasPassed(way.closes, at)
  );
}

function blockedHere(
  crop: CropRecord,
  way: SowingWay,
  place: GrowingPlace,
  containers: SowingContainers,
  warmDay: Date | null,
  at: Date,
): WayBlocked | null {
  if (way.underCover) return reachesTheGround(crop, place) ? null : 'never_reaches_the_ground';
  return blockedOutdoors(way, containers, warmDay, at);
}

function blockedOutdoors(
  way: SowingWay,
  containers: SowingContainers,
  warmDay: Date | null,
  at: Date,
): WayBlocked | null {
  if (!canHoldAFinalPosition(containers)) return 'no_final_position_here';
  return way.blocked === null && soilWarmsAfter(way, warmDay, at) ? 'soil_warms_too_late' : null;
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
  const warmDay = usualSoilWarmDay(crop, climate, place, year);
  return stated.map((way) => {
    const here = blockedHere(crop, way, place, containers, warmDay, at);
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
  const warmDay = usualSoilWarmDay(
    query.crop,
    query.climate,
    query.place,
    seasonYearFor(query, at),
  );
  if (warmDay === null || rest.length === ways.length || rest.some((way) => way.blocked === null))
    return outlookAmong(rest, at);
  return { kind: 'soil_warms_too_late', warms_on: warmDay };
}

function outlookAmong(ways: readonly SowingWay[], at: Date): SowingOutlook {
  const ahead = ways.filter((way) => !lastDayHasPassed(way.closes, at));
  if (ahead.length > 0) return whileSomethingIsAhead(ahead, at);

  const last = latestOf(ways.filter((way) => way.blocked === null));
  return last === null ? { kind: 'silenced' } : { kind: 'shut', on: last.closes };
}
