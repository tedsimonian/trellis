import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  calendarOf,
  differenceInDays,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  parseIsoDate,
  type ClimateCell,
  type GrowingPlace,
  type Planting,
  HOURS_PER_DAY,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

import {
  passDay,
  resolvePlantings,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import {
  dateFromLastFrost,
  dateOfFirstAutumnFrost,
  dateTenderPlantsGoIntoGlass,
  frostThatEndsTheCrop,
  usedLateFrostAnchor,
} from './frost-anchor.js';
import { overwintersIn } from './overwintering.js';
import { hardensOffIn } from './planting-out.js';
import { hasAStageStillWanting, wasRaisedUnderCover } from './stage.js';

const HARDENING_SHARED_START_DAYS = DAYS_PER_WEEK;

const SOW_DIRECT_CARD_MAX_DAYS = WINDOW_BOUNDS_BY_FAMILY['sow.direct'].maxHours / HOURS_PER_DAY;

export type SowWindowDating =
  | 'curated_band'
  | 'matures_before_frost'
  | 'overwinters'
  | 'chosen_after_the_window_shut'
  | 'frost_free_here'
  | 'runs_into_spring';

export interface SowWindow {
  readonly opens: Date;
  readonly closes: Date;
  readonly lateAnchored: boolean;
  readonly dating: SowWindowDating;
}

export interface SeasonQuery {
  readonly crop: CropRecord;
  readonly climate: ClimateCell;
  readonly place: GrowingPlace;
}

export interface SowingQuery extends SeasonQuery {
  readonly weeks: CuratedRange;
}

export function seasonQueryIn(context: GenerationContext, crop: CropRecord): SeasonQuery {
  return { crop, climate: context.climate, place: context.space };
}

export function sowingQueryIn(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): SowingQuery {
  return { ...seasonQueryIn(context, crop), weeks };
}

function frostAnchoredWindow(query: SowingQuery, year: number): SowWindow {
  const { crop, climate, place, weeks } = query;
  const calendar = calendarOf(place);
  const tolerance = crop.suitability.frost_tolerance;
  return {
    opens: dateFromLastFrost(climate, calendar, year, weeks.min, tolerance),
    closes: dateFromLastFrost(climate, calendar, year, weeks.max, tolerance),
    lateAnchored: usedLateFrostAnchor(climate, calendar, year, weeks.min, tolerance),
    dating: 'curated_band',
  };
}

function lastDayOfTheSeason(query: SeasonQuery, year: number): Date {
  const { crop, climate, place } = query;
  const calendar = calendarOf(place);
  const tolerance = crop.suitability.frost_tolerance;
  const spent = lastDayWithSomethingToMature(query, year);
  const end = frostThatEndsTheCrop(climate, calendar, year, tolerance);
  if (end === null) return spent ?? dateOfFirstAutumnFrost(climate, calendar, year, tolerance);
  return spentBefore(spent, end);
}

function spentBefore(spent: Date | null, end: Date): Date {
  return spent !== null && spent.getTime() < end.getTime() ? spent : end;
}

export function seasonYearFor(query: SeasonQuery, at: Date): number {
  const year = at.getUTCFullYear();
  if (!keepsAnOutdoorSeason(query.place)) return year;
  if (!lastDayHasPassed(lastDayOfTheSeason(query, year - 1), at)) return year - 1;
  return lastDayHasPassed(lastDayOfTheSeason(query, year), at) ? year + 1 : year;
}

function lastDayWithSomethingToMature(query: SeasonQuery, year: number): Date | null {
  if (daysFromSowingToHarvest(query.crop) === null) return null;
  const days = daysOfTheYearFor(query, year);
  const last = lastMaturingSowingOrWindow(query, year, days);
  if (last === null) return null;
  const opens = Math.min(...days.opens.map((day) => day.getTime()));
  if (opens > last.getTime()) return null;
  return new Date(Math.max(last.getTime(), ...days.closes.map((day) => day.getTime())));
}

function daysOfTheYearFor(
  query: SeasonQuery,
  year: number,
): { readonly opens: readonly Date[]; readonly closes: readonly Date[] } {
  const outdoor = outdoorWindowsOf(query, year);
  const indoor = indoorSowWindow(query, year);
  const windows = indoor === null ? outdoor : [...outdoor, indoor];
  const plantOut = indoor?.plantOut ?? plantOutDay(query, year);
  return { opens: windows.map((window) => window.opens), closes: closingDays(windows, plantOut) };
}

function outdoorWindowsOf(query: SeasonQuery, year: number): readonly SowWindow[] {
  const weeks = query.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  return weeks === undefined ? [] : outdoorSowWindows({ ...query, weeks }, year);
}

function closingDays(
  windows: readonly { readonly closes: Date }[],
  plantOut: Date | null,
): readonly Date[] {
  return [...windows.map((window) => window.closes), ...(plantOut === null ? [] : [plantOut])];
}

function lastMaturingSowingOrWindow(
  query: SeasonQuery,
  year: number,
  days: { readonly closes: readonly Date[] },
): Date | null {
  return lastMaturingSowing(query, year) ?? lastDayOfTheWindows(days);
}

function lastDayOfTheWindows(days: { readonly closes: readonly Date[] }): Date | null {
  return days.closes.length === 0
    ? null
    : new Date(Math.max(...days.closes.map((day) => day.getTime())));
}

export function seasonYearIn(context: GenerationContext, crop: CropRecord): number {
  return seasonYearFor(seasonQueryIn(context, crop), passDay(context));
}

export function theAutumnFrostHasPassed(context: GenerationContext, crop: CropRecord): boolean {
  if (!keepsAnOutdoorSeason(context.space)) return false;
  const at = passDay(context);
  const frost = frostThatEndsTheCrop(
    context.climate,
    calendarOf(context.space),
    at.getUTCFullYear(),
    crop.suitability.frost_tolerance,
  );
  return frost !== null && lastDayHasPassed(frost, at);
}

function yearAfterTheFrost(context: GenerationContext, crop: CropRecord): number {
  const year = passDay(context).getUTCFullYear();
  return theAutumnFrostHasPassed(context, crop) ? year + 1 : year;
}

function seedStillToSow(item: ResolvedPlanting): boolean {
  return item.planting.source === 'seed' && item.planting.status === 'planned';
}

function yearItWasStartedFor(context: GenerationContext, item: ResolvedPlanting): number {
  const { planting, crop } = item;
  return planting.started_on === undefined || planting.source !== 'seed'
    ? yearAfterTheFrost(context, crop)
    : seasonYearFor(seasonQueryIn(context, crop), parseIsoDate(planting.started_on));
}

export function plantingSeasonYearIn(context: GenerationContext, item: ResolvedPlanting): number {
  if (seedStillToSow(item)) return seasonYearIn(context, item.crop);
  return Math.max(yearAfterTheFrost(context, item.crop), yearItWasStartedFor(context, item));
}

export function daysFromSowingToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'sowing') return maturity;
  if (crop.sowing.days_to_maturity_basis !== 'transplant') return null;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  return lead === undefined ? null : maturity + Math.round(lead.max * DAYS_PER_WEEK);
}

function lastMaturingSowing(query: SeasonQuery, year: number): Date | null {
  const { crop, climate, place } = query;
  const span = daysFromSowingToHarvest(crop);
  if (span === null) return null;
  const end = frostThatEndsTheCrop(
    climate,
    calendarOf(place),
    year,
    crop.suitability.frost_tolerance,
  );
  return end === null ? null : addDays(end, -span);
}

export function lastSowingThatMatures(query: SeasonQuery, year: number): Date | null {
  if (!keepsAnOutdoorSeason(query.place)) return null;
  return lastMaturingSowing(query, year);
}

export function lastSowingBeforeTheCropEnds(query: SeasonQuery, year: number): Date | null {
  const { crop, climate, place } = query;
  if (!keepsAnOutdoorSeason(place)) return null;
  const span = daysFromSowingToHarvest(crop);
  const end = frostThatEndsTheCrop(
    climate,
    calendarOf(place),
    year,
    crop.suitability.frost_tolerance,
  );
  return span === null || end === null ? null : addDays(end, -span);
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

export function sowWindowsWhereItGrows(query: SowingQuery, year: number): readonly SowWindow[] {
  if (!keepsAnOutdoorSeason(query.place)) return [allYearIn(year)];
  return outdoorSowWindows(query, year);
}

function outdoorSowWindows(query: SowingQuery, year: number): readonly SowWindow[] {
  const spring = closedBeforeTooLateToEmerge(
    frostAnchoredWindow(query, year),
    lastSowingThatEmergesBeforeFrost(query, year),
  );
  const late = lastLateSowing(query, year);
  if (late === null || late.on.getTime() <= spring.closes.getTime()) return [spring];
  return [spring, lateWindowEndingOn(query.crop, spring, late)];
}

function closedBeforeTooLateToEmerge(spring: SowWindow, lastEmerging: Date): SowWindow {
  if (spring.closes.getTime() <= lastEmerging.getTime()) return spring;
  const closes = lastEmerging.getTime() < spring.opens.getTime() ? spring.opens : lastEmerging;
  return { ...spring, closes };
}

interface LateSowingEnd {
  readonly on: Date;
  readonly countedFrom?: Date;
  readonly dating: SowWindowDating;
}

function lastLateSowing(query: SowingQuery, year: number): LateSowingEnd | null {
  const habit = query.crop.sowing.late_sowing_habit;
  if (habit === 'none') return null;
  if (habit === 'overwinters_from_autumn_sowing' && aWinterEndsTheCrop(query, year))
    return lastOverwinteringSowing(query, year);
  return lastCountedBackSowing(query, year);
}

function aWinterEndsTheCrop(query: SeasonQuery, year: number): boolean {
  const { crop, climate, place } = query;
  return (
    frostThatEndsTheCrop(climate, calendarOf(place), year, crop.suitability.frost_tolerance) !==
    null
  );
}

function lastCountedBackSowing(query: SowingQuery, year: number): LateSowingEnd | null {
  const span = daysFromSowingToHarvest(query.crop);
  if (span === null) return null;
  const matures = lastMaturingSowing(query, year);
  if (matures === null) return runsIntoTheNextSpring(query, year, span);
  return { on: matures, dating: 'matures_before_frost' };
}

function runsIntoTheNextSpring(query: SowingQuery, year: number, span: number): LateSowingEnd {
  const { crop, climate, place } = query;
  const light = dateOfFirstAutumnFrost(
    climate,
    calendarOf(place),
    year,
    crop.suitability.frost_tolerance,
  );
  return {
    on: frostAnchoredWindow(query, year + 1).opens,
    countedFrom: addDays(light, -span),
    dating: 'runs_into_spring',
  };
}

function lastOverwinteringSowing(query: SeasonQuery, year: number): LateSowingEnd | null {
  if (!overwintersIn(query.crop, query.climate)) return null;
  return {
    on: lastSowingThatEmergesBeforeFrost(query, year),
    dating: 'overwinters',
  };
}

function lastSowingThatEmergesBeforeFrost(query: SeasonQuery, year: number): Date {
  const { crop, climate, place } = query;
  // An overwintering autumn sowing races the frost to emergence rather than to a harvest, so days to maturity are not what dates it.
  const frost = dateOfFirstAutumnFrost(
    climate,
    calendarOf(place),
    year,
    crop.suitability.frost_tolerance,
  );
  return addDays(frost, -crop.sowing.germination_days.max);
}

function lateWindowEndingOn(crop: CropRecord, spring: SowWindow, late: LateSowingEnd): SowWindow {
  return {
    opens: lateWindowOpens(crop, spring, late.countedFrom ?? late.on),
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

export function nextSowWindow(query: SowingQuery, at: Date): SowWindow | null {
  const windows = sowWindowsWhereItGrows(query, seasonYearFor(query, at));
  return windows.find((window) => !lastDayHasPassed(window.closes, at)) ?? null;
}

export function lastSowWindowOfTheYear(query: SowingQuery, at: Date): SowWindow {
  const year = seasonYearFor(query, at);
  const windows = sowWindowsWhereItGrows(query, year);
  return windows[windows.length - 1] ?? allYearIn(year);
}

export function lastOutdoorSowingWindow(query: SowingQuery, year: number): SowWindow {
  const windows = outdoorSowWindows(query, year);
  return windows[windows.length - 1] ?? frostAnchoredWindow(query, year);
}

export function firstOutdoorSowingWindow(query: SowingQuery, year: number): SowWindow {
  return frostAnchoredWindow(query, year);
}

export function plantOutDate(context: GenerationContext, item: ResolvedPlanting): Date | null {
  return plantOutDay(seasonQueryIn(context, item.crop), plantingSeasonYearIn(context, item));
}

export function plantOutDay(query: SeasonQuery, year: number): Date | null {
  const { crop, climate, place } = query;
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  const calendar = calendarOf(place);
  const tolerance = crop.suitability.frost_tolerance;
  return dateTenderPlantsGoIntoGlass(
    climate,
    calendar,
    year,
    dateFromLastFrost(climate, calendar, year, offset.min, tolerance),
    tolerance,
  );
}

export interface IndoorSowWindow {
  readonly opens: Date;
  readonly closes: Date;
  // Whether a plant with no outdoor season waits for a frost date: decisions/0039, decisions/0042.
  readonly plantOut: Date | null;
  readonly leadWeeks: number;
}

export function indoorSowWindow(query: SeasonQuery, year: number): IndoorSowWindow | null {
  const lead = query.crop.sowing.sow_indoor_weeks_before_transplant;
  if (lead === undefined) return null;
  if (!keepsAnOutdoorSeason(query.place)) {
    const { opens, closes } = allYearIn(year);
    return { opens, closes, plantOut: null, leadWeeks: lead.min };
  }
  const plantOut = plantOutDay(query, year);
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

function isBoughtAndNotYetHardening(planting: Planting): boolean {
  return (
    planting.source === 'seedling' &&
    ['planned', 'active'].includes(planting.status) &&
    planting.hardening_off_days_done === 0
  );
}

function isBoughtAndStillToPlantOut({ crop, planting }: ResolvedPlanting): boolean {
  return (
    isBoughtAndNotYetHardening(planting) &&
    wasRaisedUnderCover(crop, planting) &&
    hasAStageStillWanting(crop, planting, 'harden_off')
  );
}

export type OwnStart = (context: GenerationContext, item: ResolvedPlanting) => Date | null;

function wasHardenedOffThisWeek(context: GenerationContext, planting: Planting): boolean {
  const last = planting.last_hardened_off_on;
  return (
    last !== undefined &&
    differenceInDays(parseIsoDate(last), passDay(context)) <= HARDENING_SHARED_START_DAYS
  );
}

function isBoughtAndHardeningOff(
  context: GenerationContext,
  { crop, planting }: ResolvedPlanting,
): boolean {
  return (
    wasHardenedOffThisWeek(context, planting) &&
    planting.source === 'seedling' &&
    planting.status === 'active' &&
    planting.hardening_off_days_done > 0 &&
    wasRaisedUnderCover(crop, planting) &&
    hasAStageStillWanting(crop, planting, 'harden_off')
  );
}

function aBoughtRunIsUnderWayInTheSpace(context: GenerationContext): boolean {
  return (
    hardensOffIn(context.space.exposure) &&
    resolvePlantings(context).some((item) => isBoughtAndHardeningOff(context, item))
  );
}

function boughtHardeningOpensInTheSpace(
  context: GenerationContext,
  startOf: OwnStart,
): readonly Date[] {
  if (!hardensOffIn(context.space.exposure)) return [];
  return resolvePlantings(context)
    .filter(isBoughtAndStillToPlantOut)
    .flatMap((item) => startOf(context, item) ?? []);
}

function startsWithinAWeek(sorted: readonly Date[]): readonly (readonly Date[])[] {
  const groups: Date[][] = [];
  for (const day of sorted) {
    const group = groups.at(-1);
    if (group !== undefined && startsWithinAWeekOf(group, day)) {
      group.push(day);
    } else {
      groups.push([day]);
    }
  }
  return groups;
}

function startsWithinAWeekOf(group: readonly Date[], day: Date): boolean {
  const first = group[0];
  return first !== undefined && differenceInDays(first, day) <= HARDENING_SHARED_START_DAYS;
}

function sharedStartOf(own: Date, opens: readonly Date[]): Date {
  const sorted = [...opens, own].sort((a, b) => a.getTime() - b.getTime());
  const group = startsWithinAWeek(sorted).find((days) =>
    days.some((day) => day.getTime() === own.getTime()),
  );
  return group?.at(-1) ?? own;
}

function latestWithinAWeekOf(own: Date, opens: readonly Date[]): Date {
  const lastShared = addDays(own, HARDENING_SHARED_START_DAYS);
  return opens.reduce(
    (latest, day) =>
      day.getTime() > latest.getTime() && day.getTime() <= lastShared.getTime() ? day : latest,
    own,
  );
}

/** Bought plants whose runs would start within a week of each other start together, never before their own day, decisions/0095. */
export function sharedHardeningStart(
  context: GenerationContext,
  item: ResolvedPlanting,
  startOf: OwnStart,
): Date | null {
  const own = startOf(context, item);
  if (own === null || !isBoughtAndStillToPlantOut(item)) return own;
  const opens = boughtHardeningOpensInTheSpace(context, startOf);
  if (!aBoughtRunIsUnderWayInTheSpace(context)) return sharedStartOf(own, opens);
  const today = passDay(context);
  const dueThisWeek = (day: Date): boolean =>
    differenceInDays(today, day) <= HARDENING_SHARED_START_DAYS;
  if (dueThisWeek(own)) return latestWithinAWeekOf(own, opens.filter(dueThisWeek));
  return sharedStartOf(
    own,
    opens.filter((day) => !dueThisWeek(day)),
  );
}

export function hardeningOffOpensOnARunOf(
  context: GenerationContext,
  item: ResolvedPlanting,
  days: number,
): Date | null {
  return sharedHardeningStart(context, item, (within, one) => {
    const plantOut = plantOutDate(within, one);
    return plantOut === null ? null : addDays(plantOut, -days);
  });
}
