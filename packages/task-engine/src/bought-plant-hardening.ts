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
  HARDENING_SHORTEST_RUN_DAYS,
  hardeningSchedule,
  type HardeningStep,
  plantingsHardeningOff,
} from './hardening.js';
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

function everyNightAheadIsSettled(context: GenerationContext, item: ResolvedPlanting): boolean {
  const today = passDay(context);
  const from = formatIsoDate(today);
  const until = formatIsoDate(addDays(today, FORECAST_HORIZON_DAYS));
  const lastNight = formatIsoDate(addDays(today, FORECAST_HORIZON_DAYS - 1));
  const reached = context.forecast.days.lastDateHeld();
  if (reached === undefined || reached < lastNight) return false;
  const nights = [...context.forecast.days.inDateOrder()].filter(
    (day) => day.date >= from && day.date < until,
  );
  return nights.every((night) => nightIsSettled(item, night));
}

function everyOneWasBought(context: GenerationContext, item: ResolvedPlanting): boolean {
  const group = [item.planting, ...plantingsHardeningOff(context.space, item.crop)];
  return group.every((planting) => planting.source === 'seedling');
}

function startingDaysOf(
  context: GenerationContext,
  item: ResolvedPlanting,
  recordDays: number,
): number {
  const shortRun = everyOneWasBought(context, item) && everyNightAheadIsSettled(context, item);
  return shortRun ? Math.min(recordDays, BOUGHT_PLANT_SHORT_HARDENING_DAYS) : recordDays;
}

function finishedRunDays(planting: Planting): number | undefined {
  const { hardening_off_days_done: done, hardening_run_days: kept } = planting;
  return kept !== undefined && done >= kept ? kept : undefined;
}

function runDaysUnderWay(planting: Planting, startingDays: number, recordDays: number): number {
  const { hardening_off_days_done: done, hardening_run_days: kept } = planting;
  return done === 0 ? startingDays : Math.max(kept ?? recordDays, startingDays);
}

// decisions/0106: a run keeps the length it started with, lengthens for a cold night, and never shortens.
export function hardeningDaysOf(context: GenerationContext, item: ResolvedPlanting): number | null {
  const stated = item.crop.sowing.hardening_off_days;
  if (stated === undefined) return null;
  const finished = finishedRunDays(item.planting);
  if (finished !== undefined) return finished;
  const recordDays = Math.max(Math.round(stated.max), HARDENING_SHORTEST_RUN_DAYS);
  return runDaysUnderWay(item.planting, startingDaysOf(context, item, recordDays), recordDays);
}

export function hardeningRunFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): readonly HardeningStep[] | null {
  const days = hardeningDaysOf(context, item);
  return days === null ? null : hardeningSchedule(days);
}
