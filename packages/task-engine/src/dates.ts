import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  calendarOf,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  parseIsoDate,
  type Calendar,
  type ClimateCell,
  type GrowingPlace,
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
  calendar: Calendar,
  year: number,
  weeks: CuratedRange,
): SowWindow {
  const tolerance = crop.suitability.frost_tolerance;
  return {
    opens: dateFromLastFrost(climate, calendar, year, weeks.min, tolerance),
    closes: dateFromLastFrost(climate, calendar, year, weeks.max, tolerance),
    lateAnchored: usedLateFrostAnchor(climate, calendar, year, weeks.min, tolerance),
    dating: 'curated_band',
  };
}

function lastDayOfTheSeason(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): Date {
  const frost = dateOfFirstAutumnFrost(
    climate,
    calendarOf(place),
    year,
    crop.suitability.frost_tolerance,
  );
  const spent = lastDayWithSomethingToMature(crop, climate, place, year);
  return spent !== null && spent.getTime() < frost.getTime() ? spent : frost;
}

export function seasonYearFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): number {
  const year = at.getUTCFullYear();
  if (!keepsAnOutdoorSeason(place)) return year;
  return lastDayHasPassed(lastDayOfTheSeason(crop, climate, place, year), at) ? year + 1 : year;
}

function lastDayWithSomethingToMature(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): Date | null {
  const last = lastMaturingSowing(crop, climate, calendarOf(place), year);
  if (last === null) return null;
  const days = daysOfTheYearFor(crop, climate, place, year);
  const opens = Math.min(...days.opens.map((day) => day.getTime()));
  if (opens > last.getTime()) return null;
  return new Date(Math.max(last.getTime(), ...days.closes.map((day) => day.getTime())));
}

function daysOfTheYearFor(
  crop: CropRecord,
  climate: ClimateCell,
  place: GrowingPlace,
  year: number,
): { readonly opens: readonly Date[]; readonly closes: readonly Date[] } {
  const calendar = calendarOf(place);
  const outdoor = outdoorWindowsOf(crop, climate, calendar, year);
  const indoor = indoorSowWindow(crop, climate, year, place);
  const windows = indoor === null ? outdoor : [...outdoor, indoor];
  const plantOut = indoor?.plantOut ?? plantOutDay(crop, climate, calendar, year);
  return { opens: windows.map((window) => window.opens), closes: closingDays(windows, plantOut) };
}

function outdoorWindowsOf(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): readonly SowWindow[] {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  return weeks === undefined ? [] : outdoorSowWindows(crop, climate, calendar, year, weeks);
}

function closingDays(
  windows: readonly { readonly closes: Date }[],
  plantOut: Date | null,
): readonly Date[] {
  return [...windows.map((window) => window.closes), ...(plantOut === null ? [] : [plantOut])];
}

export function seasonYearIn(context: GenerationContext, crop: CropRecord): number {
  return seasonYearFor(crop, context.climate, passDay(context), context.space);
}

function yearAfterTheFrost(context: GenerationContext, crop: CropRecord): number {
  const at = passDay(context);
  const year = at.getUTCFullYear();
  if (!keepsAnOutdoorSeason(context.space)) return year;
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
  return lastDayHasPassed(frost, at) ? year + 1 : year;
}

function seedStillToSow(item: ResolvedPlanting): boolean {
  return item.planting.source === 'seed' && item.planting.status === 'planned';
}

export function plantingSeasonYearIn(context: GenerationContext, item: ResolvedPlanting): number {
  return seedStillToSow(item)
    ? seasonYearIn(context, item.crop)
    : yearAfterTheFrost(context, item.crop);
}

export function daysFromSowingToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'sowing') return maturity;
  if (crop.sowing.days_to_maturity_basis !== 'transplant') return null;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  return lead === undefined ? null : maturity + Math.round(lead.max * DAYS_PER_WEEK);
}

function lastMaturingSowing(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): Date | null {
  const span = daysFromSowingToHarvest(crop);
  if (span === null) return null;
  const frost = dateOfFirstAutumnFrost(climate, calendar, year, crop.suitability.frost_tolerance);
  return addDays(frost, -span);
}

export function lastSowingThatMatures(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  place: GrowingPlace,
): Date | null {
  if (!keepsAnOutdoorSeason(place)) return null;
  return lastMaturingSowing(crop, climate, calendarOf(place), year);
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
  place: GrowingPlace,
): readonly SowWindow[] {
  if (!keepsAnOutdoorSeason(place)) return [allYearIn(year)];
  return outdoorSowWindows(crop, climate, calendarOf(place), year, weeks);
}

function outdoorSowWindows(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
  weeks: CuratedRange,
): readonly SowWindow[] {
  const spring = closedBeforeTooLateToEmerge(
    frostAnchoredWindow(crop, climate, calendar, year, weeks),
    lastSowingThatEmergesBeforeFrost(crop, climate, calendar, year),
  );
  const late = lastLateSowing(crop, climate, calendar, year);
  if (late === null || late.on.getTime() <= spring.closes.getTime()) return [spring];
  return [spring, lateWindowEndingOn(crop, spring, late)];
}

function closedBeforeTooLateToEmerge(spring: SowWindow, lastEmerging: Date): SowWindow {
  if (spring.closes.getTime() <= lastEmerging.getTime()) return spring;
  const closes = lastEmerging.getTime() < spring.opens.getTime() ? spring.opens : lastEmerging;
  return { ...spring, closes };
}

interface LateSowingEnd {
  readonly on: Date;
  readonly dating: SowWindowDating;
}

function lastLateSowing(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): LateSowingEnd | null {
  const habit = crop.sowing.late_sowing_habit;
  if (habit === 'none') return null;
  if (habit === 'overwinters_from_autumn_sowing') {
    return lastOverwinteringSowing(crop, climate, calendar, year);
  }
  const matures = lastMaturingSowing(crop, climate, calendar, year);
  return matures === null ? null : { on: matures, dating: 'matures_before_frost' };
}

function lastOverwinteringSowing(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): LateSowingEnd | null {
  if (!overwintersIn(crop, climate)) return null;
  return {
    on: lastSowingThatEmergesBeforeFrost(crop, climate, calendar, year),
    dating: 'overwinters',
  };
}

function overwintersIn(crop: CropRecord, climate: ClimateCell): boolean {
  const from = crop.sowing.autumn_sowing_overwinters_from_zone;
  if (from === undefined) return true;
  const zone = Number.parseInt(climate.hardiness_zone, 10);
  return Number.isNaN(zone) || zone >= from;
}

function lastSowingThatEmergesBeforeFrost(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): Date {
  // An overwintering autumn sowing races the frost to emergence rather than to a harvest, so days to maturity are not what dates it.
  const frost = dateOfFirstAutumnFrost(climate, calendar, year, crop.suitability.frost_tolerance);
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
  place: GrowingPlace,
): SowWindow | null {
  const year = seasonYearFor(crop, climate, at, place);
  const windows = sowWindowsWhereItGrows(crop, climate, year, weeks, place);
  return windows.find((window) => !lastDayHasPassed(window.closes, at)) ?? null;
}

export function lastSowWindowOfTheYear(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  weeks: CuratedRange,
  place: GrowingPlace,
): SowWindow {
  const year = seasonYearFor(crop, climate, at, place);
  const windows = sowWindowsWhereItGrows(crop, climate, year, weeks, place);
  return windows[windows.length - 1] ?? allYearIn(year);
}

export function lastOutdoorSowingWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
  place: GrowingPlace,
): SowWindow {
  const calendar = calendarOf(place);
  const windows = outdoorSowWindows(crop, climate, calendar, year, weeks);
  return windows[windows.length - 1] ?? frostAnchoredWindow(crop, climate, calendar, year, weeks);
}

export function firstOutdoorSowingWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
  place: GrowingPlace,
): SowWindow {
  return frostAnchoredWindow(crop, climate, calendarOf(place), year, weeks);
}

export function plantOutDate(context: GenerationContext, item: ResolvedPlanting): Date | null {
  return plantOutDay(
    item.crop,
    context.climate,
    calendarOf(context.space),
    plantingSeasonYearIn(context, item),
  );
}

function plantOutDay(
  crop: CropRecord,
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): Date | null {
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(climate, calendar, year, offset.min, crop.suitability.frost_tolerance);
}

export interface IndoorSowWindow {
  readonly opens: Date;
  readonly closes: Date;
  // Whether a plant with no outdoor season waits for a frost date: decisions/0039, decisions/0042.
  readonly plantOut: Date | null;
  readonly leadWeeks: number;
}

export function indoorSowWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  place: GrowingPlace,
): IndoorSowWindow | null {
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  if (lead === undefined) return null;
  if (!keepsAnOutdoorSeason(place)) {
    const { opens, closes } = allYearIn(year);
    return { opens, closes, plantOut: null, leadWeeks: lead.min };
  }
  const plantOut = plantOutDay(crop, climate, calendarOf(place), year);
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
