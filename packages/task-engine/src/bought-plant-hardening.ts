import {
  addDays,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  formatIsoDate,
  frostWasAnswered,
  type Planting,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from './context.js';
import { PROTECTIVE_FROST_BANDS } from './frost-anchor.js';
import {
  HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C,
  hardeningSchedule,
  type HardeningStep,
  plantingsHardeningOff,
  statedRunDays,
} from './hardening.js';
import { hardeningOffOpensOnARunOf } from './dates.js';
import { frostToleranceAtStage } from './stage.js';

// decisions/0106: why a bought plant gets a short run in settled weather.
const BOUGHT_PLANT_SHORT_HARDENING_DAYS = 9;

function isTender({ crop, planting }: ResolvedPlanting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'tender' || tolerance === 'very_tender';
}

function nightIsSettled(item: ResolvedPlanting, night: ForecastDay): boolean {
  if (!frostWasAnswered(night) || PROTECTIVE_FROST_BANDS.includes(night.frost_band)) return false;
  return !isTender(item) || night.temperature_min_c >= HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C;
}

function everyNightAheadIsSettled(
  context: GenerationContext,
  item: ResolvedPlanting,
  startDay: Date,
): boolean {
  const today = passDay(context);
  const from = formatIsoDate(startDay);
  const until = formatIsoDate(addDays(today, FORECAST_HORIZON_DAYS));
  const lastNight = formatIsoDate(addDays(today, FORECAST_HORIZON_DAYS - 1));
  const reached = context.forecast.days.lastDateHeld();
  if (reached === undefined || reached < lastNight || from > lastNight) return false;
  const nights = [...context.forecast.days.inDateOrder()].filter(
    (day) => day.date >= from && day.date < until,
  );
  return nights.every((night) => nightIsSettled(item, night));
}

function everyOneWasBought(context: GenerationContext, item: ResolvedPlanting): boolean {
  const group = [item.planting, ...plantingsHardeningOff(context.space, item.crop)];
  return group.every((planting) => planting.source === 'seedling');
}

function shortRunStartsOn(context: GenerationContext, item: ResolvedPlanting): Date {
  const today = passDay(context);
  const start = hardeningOffOpensOnARunOf(context, item, BOUGHT_PLANT_SHORT_HARDENING_DAYS);
  return start !== null && start.getTime() > today.getTime() ? start : today;
}

/**
 * Gives the length a run would start with today. Bought plants whose nights ahead are all settled
 * get the short run, the shortest the published ramp can draw, unless the record states a shorter
 * one.
 */
function startingDaysOf(
  context: GenerationContext,
  item: ResolvedPlanting,
  recordDays: number,
): number {
  const shortRun =
    everyOneWasBought(context, item) &&
    everyNightAheadIsSettled(context, item, shortRunStartsOn(context, item));
  return shortRun ? Math.min(recordDays, BOUGHT_PLANT_SHORT_HARDENING_DAYS) : recordDays;
}

function reachedTheNights(done: number, kept: number): boolean {
  return done >= kept || hardeningSchedule(kept)?.[done - 1]?.phase === 'overnight';
}

/**
 * Gives the stored length of a run that has reached its nights out. Such a run keeps its length, so
 * a cold night that enters the forecast later never sends the plants back to daytime hours.
 */
function settledRunDays(planting: Planting): number | undefined {
  const { hardening_off_days_done: done, hardening_run_days: kept } = planting;
  return kept !== undefined && reachedTheNights(done, kept) ? kept : undefined;
}

function runDaysUnderWay(planting: Planting, startingDays: number, recordDays: number): number {
  const { hardening_off_days_done: done, hardening_run_days: kept } = planting;
  return done === 0 ? startingDays : Math.max(kept ?? recordDays, startingDays);
}

/**
 * Gives a planting's hardening run in days. A run keeps the length it started with, lengthens to
 * the record's full run for a cold night, and never shortens.
 *
 * @returns null where the crop record states no hardening run.
 */
export function hardeningDaysOf(context: GenerationContext, item: ResolvedPlanting): number | null {
  const stated = item.crop.sowing.hardening_off_days;
  if (stated === undefined) return null;
  const settled = settledRunDays(item.planting);
  if (settled !== undefined) return settled;
  const recordDays = statedRunDays(stated);
  return runDaysUnderWay(item.planting, startingDaysOf(context, item, recordDays), recordDays);
}

export function hardeningRunFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): readonly HardeningStep[] | null {
  const days = hardeningDaysOf(context, item);
  return days === null ? null : hardeningSchedule(days);
}
