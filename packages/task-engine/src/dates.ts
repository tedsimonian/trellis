import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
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
  frostCalendarAt,
  frostThatEndsTheCrop,
  type LastFrostOffset,
  usedLateFrostAnchor,
} from './frost/frost-anchor.js';
import { statedRunDays } from './hardening/hardening.js';
import { overwintersIn } from './sowing/overwintering.js';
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

export function frostThatEndsTheCropFor(query: SeasonQuery, year: number): Date | null {
  const { crop, climate, place } = query;
  return frostThatEndsTheCrop(
    frostCalendarAt(climate, place),
    year,
    crop.suitability.frost_tolerance,
  );
}

export function firstAutumnFrostFor(query: SeasonQuery, year: number): Date {
  const { crop, climate, place } = query;
  return dateOfFirstAutumnFrost(
    frostCalendarAt(climate, place),
    year,
    crop.suitability.frost_tolerance,
  );
}

export function frostAnchoredWindow(query: SowingQuery, year: number): SowWindow {
  const { crop, climate, place, weeks } = query;
  const calendar = frostCalendarAt(climate, place);
  const tolerance = crop.suitability.frost_tolerance;
  const earliest: LastFrostOffset = { weeks: weeks.min, tolerance };
  return {
    opens: dateFromLastFrost(calendar, year, earliest),
    closes: dateFromLastFrost(calendar, year, { weeks: weeks.max, tolerance }),
    lateAnchored: usedLateFrostAnchor(calendar, year, earliest),
    dating: 'curated_band',
  };
}

function autumnStockWindowClose(query: SeasonQuery, year: number): Date | null {
  if (query.crop.sowing.plant_weeks_relative_to_first_frost === undefined) return null;
  return plantStockWindowInYear(query, year)?.closes ?? null;
}

function lastDayOfTheSeason(query: SeasonQuery, year: number): Date {
  const stockClose = autumnStockWindowClose(query, year);
  if (stockClose !== null) return stockClose;
  const spent = lastDayWithSomethingToMature(query, year);
  const end = frostThatEndsTheCropFor(query, year);
  if (end === null) return spent ?? firstAutumnFrostFor(query, year);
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
  const frost = frostThatEndsTheCropFor(seasonQueryIn(context, crop), at.getUTCFullYear());
  return frost !== null && lastDayHasPassed(frost, at);
}

function yearAfterTheFrost(context: GenerationContext, crop: CropRecord): number {
  const year = passDay(context).getUTCFullYear();
  return theAutumnFrostHasPassed(context, crop) ? year + 1 : year;
}

function seedStillToSow(resolved: ResolvedPlanting): boolean {
  return resolved.planting.source === 'seed' && resolved.planting.status === 'planned';
}

function yearItWasStartedFor(context: GenerationContext, resolved: ResolvedPlanting): number {
  const { planting, crop } = resolved;
  return planting.started_on === undefined || planting.source !== 'seed'
    ? yearAfterTheFrost(context, crop)
    : seasonYearFor(seasonQueryIn(context, crop), parseIsoDate(planting.started_on));
}

export function plantingSeasonYearIn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): number {
  if (seedStillToSow(resolved)) return seasonYearIn(context, resolved.crop);
  return Math.max(
    yearAfterTheFrost(context, resolved.crop),
    yearItWasStartedFor(context, resolved),
  );
}

export function daysFromSowingToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'sowing') return maturity;
  if (crop.sowing.days_to_maturity_basis !== 'transplant') return null;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  return lead === undefined ? null : maturity + Math.round(lead.max * DAYS_PER_WEEK);
}

function lastMaturingSowing(query: SeasonQuery, year: number): Date | null {
  const span = daysFromSowingToHarvest(query.crop);
  if (span === null) return null;
  const end = frostThatEndsTheCropFor(query, year);
  return end === null ? null : addDays(end, -span);
}

export function lastSowingThatMatures(query: SeasonQuery, year: number): Date | null {
  if (!keepsAnOutdoorSeason(query.place)) return null;
  return autumnStockWindowClose(query, year) ?? lastMaturingSowing(query, year);
}

function lastAnnualSowingBeforeTheCropEnds(query: SeasonQuery, year: number): Date | null {
  const span = daysFromSowingToHarvest(query.crop);
  const end = frostThatEndsTheCropFor(query, year);
  if (span === null || end === null) return null;
  return addDays(end, -span);
}

export function lastSowingBeforeTheCropEnds(query: SeasonQuery, year: number): Date | null {
  if (!keepsAnOutdoorSeason(query.place)) return null;
  return autumnStockWindowClose(query, year) ?? lastAnnualSowingBeforeTheCropEnds(query, year);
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
  return frostThatEndsTheCropFor(query, year) !== null;
}

function lastCountedBackSowing(query: SowingQuery, year: number): LateSowingEnd | null {
  const span = daysFromSowingToHarvest(query.crop);
  if (span === null) return null;
  const matures = lastMaturingSowing(query, year);
  if (matures === null) return runsIntoTheNextSpring(query, year, span);
  return { on: matures, dating: 'matures_before_frost' };
}

function runsIntoTheNextSpring(query: SowingQuery, year: number, span: number): LateSowingEnd {
  const light = firstAutumnFrostFor(query, year);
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

/**
 * Dates the last overwintering autumn sowing by the germination it needs before the frost, since
 * such a sowing races the frost to emergence rather than to a harvest.
 */
function lastSowingThatEmergesBeforeFrost(query: SeasonQuery, year: number): Date {
  const frost = firstAutumnFrostFor(query, year);
  return addDays(frost, -query.crop.sowing.germination_days.max);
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

/**
 * Opens a late sowing window at the spring window's close. Only a frost-hardy crop with no heat
 * limit opens it later, one card's span before the last day, because extension sources publish the
 * earliest outdoor sowing and the frost cutoff and name no day between them when the crop may not
 * go in.
 */
function lateWindowOpens(crop: CropRecord, spring: SowWindow, last: Date): Date {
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

export function plantOutDate(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  return plantOutDay(
    seasonQueryIn(context, resolved.crop),
    plantingSeasonYearIn(context, resolved),
  );
}

function weeksFromTheFirstFrost(query: SeasonQuery, year: number, weeks: number): Date {
  const frost = firstAutumnFrostFor(query, year);
  return addDays(frost, Math.round(weeks * DAYS_PER_WEEK));
}

function plantStockWindowInYear(query: SeasonQuery, year: number): SowWindow | null {
  const spring = query.crop.sowing.plant_weeks_relative_to_last_frost;
  if (spring !== undefined) return frostAnchoredWindow({ ...query, weeks: spring }, year);
  const autumn = query.crop.sowing.plant_weeks_relative_to_first_frost;
  if (autumn === undefined) return null;
  return {
    opens: weeksFromTheFirstFrost(query, year, autumn.min),
    closes: weeksFromTheFirstFrost(query, year, autumn.max),
    lateAnchored: false,
    dating: 'curated_band',
  };
}

/**
 * Dates the planting window still ahead for pieces, cloves, sets or crowns.
 *
 * @returns null when this year's window and the next have both shut.
 */
export function plantStockWindowFor(query: SeasonQuery, at: Date): SowWindow | null {
  const year = at.getUTCFullYear();
  const windows = [year - 1, year, year + 1].flatMap((one) => {
    const window = plantStockWindowInYear(query, one);
    return window === null ? [] : [window];
  });
  const ahead = windows.filter((window) => !lastDayHasPassed(window.closes, at));
  if (ahead.length === 0) return null;
  return ahead.reduce((earliest, window) =>
    window.opens.getTime() < earliest.opens.getTime() ? window : earliest,
  );
}

export function plantOutDay(query: SeasonQuery, year: number): Date | null {
  const { crop, climate, place } = query;
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateTenderPlantsGoIntoGlass(frostCalendarAt(climate, place), year, {
    weeks: offset.min,
    tolerance: crop.suitability.frost_tolerance,
  });
}

export interface IndoorSowWindow {
  readonly opens: Date;
  readonly closes: Date;
  readonly plantOut: Date | null;
  readonly leadWeeks: number;
}

/**
 * Gives the window for sowing indoors. A space with no outdoor season, indoors or under heated
 * glass, sows all year and waits for no frost date, so its `plantOut` is null.
 *
 * @returns null where the record states no indoor lead, or no plant-out day can be dated.
 */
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

export function readyToMoveIndoorsOn({ crop, planting }: ResolvedPlanting): Date | null {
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

export type OwnStart = (context: GenerationContext, resolved: ResolvedPlanting) => Date | null;

interface BoughtStart {
  readonly plantingId: string;
  readonly onTheLongestRun: Date;
  readonly own: Date;
}

function startOnTheLongestRun(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const stated = resolved.crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, resolved);
  return stated === undefined || plantOut === null
    ? null
    : addDays(plantOut, -statedRunDays(stated));
}

function boughtStartsInTheSpace(
  context: GenerationContext,
  startOf: OwnStart,
): readonly BoughtStart[] {
  if (!hardensOffIn(context.space.exposure)) return [];
  return resolvePlantings(context)
    .filter(isBoughtAndStillToPlantOut)
    .flatMap((resolved) => {
      const onTheLongestRun = startOnTheLongestRun(context, resolved);
      const own = startOf(context, resolved);
      return onTheLongestRun === null || own === null
        ? []
        : [{ plantingId: resolved.planting.id, onTheLongestRun, own }];
    });
}

function startsWithinAWeek(sorted: readonly BoughtStart[]): readonly (readonly BoughtStart[])[] {
  const groups: BoughtStart[][] = [];
  for (const start of sorted) {
    const group = groups.at(-1);
    if (group !== undefined && startsWithinAWeekOf(group, start)) {
      group.push(start);
    } else {
      groups.push([start]);
    }
  }
  return groups;
}

function startsWithinAWeekOf(group: readonly BoughtStart[], start: BoughtStart): boolean {
  const first = group[0];
  return (
    first !== undefined &&
    differenceInDays(first.onTheLongestRun, start.onTheLongestRun) <= HARDENING_SHARED_START_DAYS
  );
}

function latestOwnStart(group: readonly BoughtStart[], own: Date): Date {
  return group.reduce(
    (latest, start) => (start.own.getTime() > latest.getTime() ? start.own : latest),
    own,
  );
}

/**
 * Starts bought plants together when their starts on their longest runs fall within a week of each
 * other. The group starts on the latest day any of them would start on the run it has today, so no
 * plant starts before its own day.
 */
export function sharedHardeningStart(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  startOf: OwnStart,
): Date | null {
  const own = startOf(context, resolved);
  if (own === null || !isBoughtAndStillToPlantOut(resolved)) return own;
  const sorted = [...boughtStartsInTheSpace(context, startOf)].sort(
    (a, b) => a.onTheLongestRun.getTime() - b.onTheLongestRun.getTime(),
  );
  const group = startsWithinAWeek(sorted).find((starts) =>
    starts.some((start) => start.plantingId === resolved.planting.id),
  );
  return group === undefined ? own : latestOwnStart(group, own);
}

export function hardeningOffOpensOnARunOf(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  days: number,
): Date | null {
  return sharedHardeningStart(context, resolved, (within, member) => {
    const plantOut = plantOutDate(within, member);
    return plantOut === null ? null : addDays(plantOut, -days);
  });
}
