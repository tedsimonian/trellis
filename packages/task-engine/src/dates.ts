import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  facesTheOutdoorNight,
  lastDayHasPassed,
  parseIsoDate,
  type ClimateCell,
  type Exposure,
  type Planting,
} from '@trellis/domain';
import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import { dateFromLastFrost, dateOfFirstAutumnFrost, usedLateFrostAnchor } from './frost-anchor.js';

const DAYS_PER_WEEK = 7;

const HOURS_PER_DAY = 24;

const SOW_DIRECT_CARD_MAX_DAYS = WINDOW_BOUNDS_BY_FAMILY['sow.direct'].maxHours / HOURS_PER_DAY;

export type SowWindowDating =
  | 'curated_band'
  | 'matures_before_frost'
  | 'overwinters'
  | 'chosen_after_the_window_shut'
  | 'frost_free_here';

export interface SowWindow {
  readonly opens: Date;
  readonly closes: Date;
  readonly lateAnchored: boolean;
  readonly dating: SowWindowDating;
}

function frostAnchoredWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): SowWindow {
  const tolerance = crop.suitability.frost_tolerance;
  return {
    opens: dateFromLastFrost(climate, year, weeks.min, tolerance),
    closes: dateFromLastFrost(climate, year, weeks.max, tolerance),
    lateAnchored: usedLateFrostAnchor(climate, year, weeks.min, tolerance),
    dating: 'curated_band',
  };
}

export function seasonYearFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): number {
  const year = at.getUTCFullYear();
  if (!facesTheOutdoorNight(exposure)) return year;
  const frost = dateOfFirstAutumnFrost(climate, year, crop.suitability.frost_tolerance);
  if (lastDayHasPassed(frost, at)) return year + 1;
  return nothingLeftToMature(crop, climate, year, at) ? year + 1 : year;
}

function nothingLeftToMature(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  at: Date,
): boolean {
  const last = lastMaturingSowing(crop, climate, year);
  if (last === null || !lastDayHasPassed(last, at)) return false;
  const days = daysOfTheYearFor(crop, climate, year);
  const opens = Math.min(...days.opens.map((day) => day.getTime()));
  return opens <= last.getTime() && days.closes.every((day) => lastDayHasPassed(day, at));
}

function daysOfTheYearFor(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): { readonly opens: readonly Date[]; readonly closes: readonly Date[] } {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  const outdoor = weeks === undefined ? [] : outdoorSowWindows(crop, climate, year, weeks);
  const indoor = indoorSowWindow(crop, climate, year, 'outdoor');
  const windows = indoor === null ? outdoor : [...outdoor, indoor];
  const plantOut = indoor?.plantOut ?? plantOutDay(crop, climate, year);
  return {
    opens: windows.map((window) => window.opens),
    closes: [...windows.map((window) => window.closes), ...(plantOut === null ? [] : [plantOut])],
  };
}

export function seasonYearIn(context: GenerationContext, crop: CropRecord): number {
  return seasonYearFor(crop, context.climate, passDay(context), context.space.exposure);
}

export function plantingSeasonYearIn(context: GenerationContext, item: ResolvedPlanting): number {
  const { crop, planting } = item;
  if (planting.source === 'seed') return seasonYearIn(context, crop);
  const at = passDay(context);
  const year = at.getUTCFullYear();
  if (!facesTheOutdoorNight(context.space.exposure)) return year;
  const frost = dateOfFirstAutumnFrost(context.climate, year, crop.suitability.frost_tolerance);
  return lastDayHasPassed(frost, at) ? year + 1 : year;
}

export function daysFromSowingToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'sowing') return maturity;
  if (crop.sowing.days_to_maturity_basis !== 'transplant') return null;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  return lead === undefined ? null : maturity + Math.round(lead.max * DAYS_PER_WEEK);
}

function lastMaturingSowing(crop: CropRecord, climate: ClimateCell, year: number): Date | null {
  const span = daysFromSowingToHarvest(crop);
  if (span === null) return null;
  return addDays(dateOfFirstAutumnFrost(climate, year, crop.suitability.frost_tolerance), -span);
}

export function lastSowingThatMatures(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  exposure: Exposure,
): Date | null {
  if (!facesTheOutdoorNight(exposure)) return null;
  return lastMaturingSowing(crop, climate, year);
}

const JANUARY = 0;

const DECEMBER = 11;

const LAST_DAY_OF_DECEMBER = 31;

export function allYearIn(year: number): SowWindow {
  return {
    opens: new Date(Date.UTC(year, JANUARY, 1)),
    closes: new Date(Date.UTC(year, DECEMBER, LAST_DAY_OF_DECEMBER)),
    lateAnchored: false,
    dating: 'frost_free_here',
  };
}

export function sowWindowsWhereItGrows(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
  exposure: Exposure,
): readonly SowWindow[] {
  if (!facesTheOutdoorNight(exposure)) return [allYearIn(year)];
  return outdoorSowWindows(crop, climate, year, weeks);
}

function outdoorSowWindows(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): readonly SowWindow[] {
  const spring = frostAnchoredWindow(crop, climate, year, weeks);
  const late = lastLateSowing(crop, climate, year);
  if (late === null || late.on.getTime() <= spring.closes.getTime()) return [spring];
  return [spring, lateWindowEndingOn(crop, spring, late)];
}

interface LateSowingEnd {
  readonly on: Date;
  readonly dating: SowWindowDating;
}

function lastLateSowing(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): LateSowingEnd | null {
  const habit = crop.sowing.late_sowing_habit;
  if (habit === 'none') return null;
  if (habit === 'overwinters_from_autumn_sowing') {
    return { on: lastSowingThatEmergesBeforeFrost(crop, climate, year), dating: 'overwinters' };
  }
  const matures = lastMaturingSowing(crop, climate, year);
  return matures === null ? null : { on: matures, dating: 'matures_before_frost' };
}

function lastSowingThatEmergesBeforeFrost(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): Date {
  // An overwintering autumn sowing races the frost to emergence rather than to a harvest, so days to maturity are not what dates it.
  const frost = dateOfFirstAutumnFrost(climate, year, crop.suitability.frost_tolerance);
  return addDays(frost, -crop.sowing.germination_days.max);
}

function lateWindowEndingOn(crop: CropRecord, spring: SowWindow, late: LateSowingEnd): SowWindow {
  return {
    opens: lateWindowOpens(crop, spring, late.on),
    closes: late.on,
    lateAnchored: false,
    dating: late.dating,
  };
}

function hasNoHeatToHoldBy(crop: CropRecord): boolean {
  if (crop.heat !== null || crop.sowing.succession_habit === 'interval') return false;
  const tolerance = crop.suitability.frost_tolerance;
  return tolerance === 'very_hardy' || tolerance === 'hardy' || tolerance === 'half_hardy';
}

function lateWindowOpens(crop: CropRecord, spring: SowWindow, last: Date): Date {
  // Extension sources publish the earliest outdoor sowing and the frost cutoff, and name no day in between when the crop may not go in.
  if (!hasNoHeatToHoldBy(crop)) return spring.closes;
  const run = addDays(last, -SOW_DIRECT_CARD_MAX_DAYS);
  return run.getTime() > spring.closes.getTime() ? run : spring.closes;
}

export function nextSowWindow(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  weeks: CuratedRange,
  exposure: Exposure,
): SowWindow | null {
  const year = seasonYearFor(crop, climate, at, exposure);
  const windows = sowWindowsWhereItGrows(crop, climate, year, weeks, exposure);
  return windows.find((window) => !lastDayHasPassed(window.closes, at)) ?? null;
}

export function lastOutdoorSowingWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): SowWindow {
  const windows = outdoorSowWindows(crop, climate, year, weeks);
  return windows[windows.length - 1] ?? frostAnchoredWindow(crop, climate, year, weeks);
}

export function plantOutDate(context: GenerationContext, item: ResolvedPlanting): Date | null {
  return plantOutDay(item.crop, context.climate, plantingSeasonYearIn(context, item));
}

function plantOutDay(crop: CropRecord, climate: ClimateCell, year: number): Date | null {
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(climate, year, offset.min, crop.suitability.frost_tolerance);
}

export interface IndoorSowWindow {
  readonly opens: Date;
  readonly closes: Date;
  // Whether a plant that stays indoors waits for a frost date: decisions/0039.
  readonly plantOut: Date | null;
  readonly leadWeeks: number;
}

export function indoorSowWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  exposure: Exposure,
): IndoorSowWindow | null {
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (lead === undefined) return null;
  if (!facesTheOutdoorNight(exposure)) {
    const { opens, closes } = allYearIn(year);
    return { opens, closes, plantOut: null, leadWeeks: lead.min };
  }
  const plantOut = plantOutDay(crop, climate, year);
  if (plantOut === null) return null;
  return {
    opens: addDays(plantOut, -Math.round(lead.max * DAYS_PER_WEEK)),
    closes: addDays(plantOut, -Math.round(lead.min * DAYS_PER_WEEK)),
    plantOut,
    leadWeeks: lead.min,
  };
}

export function readyToMoveIndoorsOn(crop: CropRecord, planting: Planting): Date | null {
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (planting.source !== 'seed' || planting.started_on === undefined || lead === undefined) {
    return null;
  }
  return addDays(parseIsoDate(planting.started_on), Math.round(lead.min * DAYS_PER_WEEK));
}

export function hardeningOffOpens(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const days = item.crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, item);
  if (days === undefined || plantOut === null) return null;
  return addDays(plantOut, -Math.round(days.max));
}
