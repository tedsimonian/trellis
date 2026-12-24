import {
  addDays,
  frostRegimeOf,
  canHoldAFinalPosition,
  DAYS_PER_WEEK,
  dateOfClimateDayInSeason,
  endOfLastDay,
  lastDayHasPassed,
  SOIL_TEMPERATURE_GATE_C,
  WARM_SOIL_TEMPERATURE_C,
  type ClimateCell,
  type ContainerKind,
  type GrowingPlace,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from '../confidence.js';
import {
  indoorSowWindow,
  seasonYearFor,
  type SeasonQuery,
  sowWindowsWhereItGrows,
} from '../dates.js';
import { reachesTheGround } from '../planting-out.js';
import { sowDirectFields, sowIndoorFields } from './sowing-confidence.js';
import type { RaisedIn } from '../stage.js';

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
      readonly warms_on: Date | null;
    }
  | { readonly kind: 'needs_outdoors' }
  | { readonly kind: 'never_reaches_the_ground' };

export interface SowingSpan {
  readonly opens: Date;
  readonly closes: Date;
}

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
  readonly raisedIn: RaisedIn;
}

function directWays(query: SeasonQuery, year: number): readonly SowingWay[] {
  const { crop } = query;
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || !crop.sowing.propagation_methods.includes('direct_sow')) return [];
  return sowWindowsWhereItGrows({ ...query, weeks }, year).map((window) => ({
    opens: window.opens,
    closes: window.closes,
    blocked:
      silencingField(crop, sowDirectFields(crop, window)) === null ? null : 'figures_are_missing',
    raisedIn: 'where_it_grows',
  }));
}

function indoorWay(query: SeasonQuery, year: number): SowingWay | null {
  const { crop } = query;
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window = indoorSowWindow(query, year);
  if (window === null) return null;
  return {
    opens: window.opens,
    closes: window.closes,
    blocked: silencingField(crop, sowIndoorFields(window)) === null ? null : 'figures_are_missing',
    raisedIn: 'under_cover',
  };
}

interface SoilWarmth {
  readonly warms_on: Date | null;
  readonly sowing_days_needed: number;
}

const ONE_SOWING_DAY = 1;

const WARM_SOIL_SOWING_DAYS = DAYS_PER_WEEK;

const SOIL_NEVER_WARMS: SoilWarmth = { warms_on: null, sowing_days_needed: WARM_SOIL_SOWING_DAYS };

/**
 * Gives when the soil a crop waits for is usually warm enough, with a null `warms_on` where it
 * never is. A crop whose germination minimum reaches `WARM_SOIL_TEMPERATURE_C`, the 60 F most
 * warm-soil crops state, waits for the warm soil day. Any other crop waits for the ten-degree day.
 *
 * @returns null where the crop waits for no soil warmth here, or the cell holds no day to wait for.
 */
function usualSoilWarmth({ crop, climate, place }: SeasonQuery, year: number): SoilWarmth | null {
  if (!needsWarmSoil(crop, place)) return null;
  if (germinationMinimum(crop) < WARM_SOIL_TEMPERATURE_C) {
    return soilWarmthOn({
      climate,
      day: climate.soil_temp_10c_day_of_year,
      year,
      daysNeeded: ONE_SOWING_DAY,
    });
  }
  return warmLineSoilWarmth(climate, year);
}

/**
 * Gives when the soil reaches the warm line. The cell's `warm_soil_never` says whether most years'
 * soil never gets there, and is null where nobody has worked it out, so the ten-degree day stands
 * in. Only that marker says never: a null warm soil day alone cannot tell never from not yet.
 */
function warmLineSoilWarmth(climate: ClimateCell, year: number): SoilWarmth | null {
  if (climate.warm_soil_never === true) return SOIL_NEVER_WARMS;
  if (climate.warm_soil_day_of_year === null) {
    return soilWarmthOn({
      climate,
      day: climate.soil_temp_10c_day_of_year,
      year,
      daysNeeded: ONE_SOWING_DAY,
    });
  }
  return soilWarmthOn({
    climate,
    day: climate.warm_soil_day_of_year,
    year,
    daysNeeded: WARM_SOIL_SOWING_DAYS,
  });
}

interface SoilWarmthQuery {
  readonly climate: ClimateCell;
  readonly day: number | null;
  readonly year: number;
  readonly daysNeeded: number;
}

function soilWarmthOn({ climate, day, year, daysNeeded }: SoilWarmthQuery): SoilWarmth | null {
  return day === null
    ? null
    : { warms_on: dateOfClimateDayInSeason(climate, year, day), sowing_days_needed: daysNeeded };
}

function germinationMinimum(crop: CropRecord): number {
  return crop.sowing.soil_temp_germination_min_c ?? Number.NEGATIVE_INFINITY;
}

/**
 * Reports whether an outdoor sowing waits for the soil to warm: its germination minimum is at or
 * above the ten degrees extension services publish warm-soil guidance against.
 */
function needsWarmSoil(crop: CropRecord, place: GrowingPlace): boolean {
  return frostRegimeOf(place) === 'outdoor' && germinationMinimum(crop) >= SOIL_TEMPERATURE_GATE_C;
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

interface OutdoorSowing {
  readonly containers: SowingContainers;
  readonly warmth: SoilWarmth | null;
  readonly at: Date;
}

function blockedHere(
  query: SeasonQuery,
  way: SowingWay,
  outdoors: OutdoorSowing,
): WayBlocked | null {
  if (way.raisedIn === 'under_cover')
    return reachesTheGround(query.crop, query.place) ? null : 'never_reaches_the_ground';
  return blockedOutdoors(way, outdoors);
}

function blockedOutdoors(way: SowingWay, outdoors: OutdoorSowing): WayBlocked | null {
  const { containers, warmth, at } = outdoors;
  if (!canHoldAFinalPosition(containers)) return 'no_final_position_here';
  return way.blocked === null && soilWarmsAfter(way, warmth, at) ? 'soil_warms_too_late' : null;
}

export function sowingWaysFor(
  query: SeasonQuery,
  at: Date,
  containers: SowingContainers = [],
): readonly SowingWay[] {
  const year = seasonYearFor(query, at);
  const indoor = indoorWay(query, year);
  const direct = directWays(query, year);
  const stated = indoor === null ? direct : [...direct, indoor];
  const outdoors: OutdoorSowing = { containers, warmth: usualSoilWarmth(query, year), at };
  return stated.map((way) => {
    const here = blockedHere(query, way, outdoors);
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
    indoors: spanOf(real.filter((way) => way.raisedIn === 'under_cover')),
    outdoors: spanOf(real.filter((way) => way.raisedIn === 'where_it_grows')),
  };
}

/**
 * Says when and how a crop can be sown here. A `soil_warms_too_late` outlook carries a null
 * `warms_on` where the soil never gets warm enough.
 */
export function sowingOutlookFor(
  query: SeasonQuery,
  at: Date,
  containers: SowingContainers = [],
): SowingOutlook {
  const stated = sowingWaysFor(query, at, containers);
  if (stated.length === 0)
    return { kind: 'available', opens: null, closes: null, indoors: null, outdoors: null };

  const here = stated.filter((way) => way.blocked !== 'no_final_position_here');
  if (here.length === 0) return { kind: 'needs_outdoors' };

  const ways = here.filter((way) => way.blocked !== 'never_reaches_the_ground');
  if (ways.length === 0) return { kind: 'never_reaches_the_ground' };
  return outlookWithSoil(ways, query, at);
}

function outlookWithSoil(ways: readonly SowingWay[], query: SeasonQuery, at: Date): SowingOutlook {
  const rest = ways.filter((way) => way.blocked !== 'soil_warms_too_late');
  const warmth = usualSoilWarmth(query, seasonYearFor(query, at));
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
