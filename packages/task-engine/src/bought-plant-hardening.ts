import {
  addDays,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  formatIsoDate,
  frostWasAnswered,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from './context.js';
import { PROTECTIVE_FROST_BANDS } from './frost-anchor.js';
import {
  HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C,
  hardeningSchedule,
  type HardeningStep,
} from './hardening.js';
import { frostToleranceAtStage } from './stage.js';

// decisions/0102: why a bought plant gets a short run in settled weather.
export const BOUGHT_PLANT_SHORT_HARDENING_DAYS = 9;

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
  const nights = [...context.forecast.days.inDateOrder()].filter(
    (day) => day.date >= from && day.date < until,
  );
  return nights.length > 0 && nights.every((night) => nightIsSettled(item, night));
}

export function hardeningDaysOf(context: GenerationContext, item: ResolvedPlanting): number | null {
  const stated = item.crop.sowing.hardening_off_days;
  if (stated === undefined) return null;
  const days = Math.round(stated.max);
  const shortRun = item.planting.source === 'seedling' && everyNightAheadIsSettled(context, item);
  return shortRun ? Math.min(days, BOUGHT_PLANT_SHORT_HARDENING_DAYS) : days;
}

export function hardeningRunFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): readonly HardeningStep[] | null {
  const days = hardeningDaysOf(context, item);
  return days === null ? null : hardeningSchedule(days);
}
