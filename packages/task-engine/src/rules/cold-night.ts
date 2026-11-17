import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  DAYS_PER_WEEK,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  type HeldReason,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  type Planting,
  TENDER_PLANT_OUT_MIN_NIGHT_C,
} from '@trellis/domain';
import { type GenerationContext } from '../context.js';
import { killedByAHardFreeze, killingLowC } from '../frost-anchor.js';
import { isUnheated } from '../greenhouse.js';
import { frostToleranceAtStage } from '../stage.js';
import { familyOf, templateIdOf } from '../templates.js';
import { stated } from './builder.js';

// The forecast low a tender plant is not planted outdoors at, and how many nights from tonight it looks: decisions/0059-outdoors-a-tender-plant-waits-out-a-frost-night.md.
const OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C = 2;
const OUTDOOR_TENDER_PLANT_OUT_NIGHTS = 3;

// A frost-hardy plant waits out a night colder than its stage's killing low over the same nights: decisions/0093-a-hardy-plant-waits-out-a-hard-freeze-night.md.
const OUTDOOR_HARDY_PLANT_OUT_NIGHTS = 3;
export function isColdTender(crop: CropRecord, planting: Planting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'tender' || tolerance === 'very_tender';
}

export function coldNightHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): string | null {
  if (isColdTender(crop, planting) && isUnheated(context.space)) {
    return unheatedGreenhouseColdHold(context);
  }
  const night = outdoorKillingNightFrom(context, crop, planting, context.today);
  return night === null
    ? null
    : `${coldNightLow(context, night)}, ${killingNightReason(crop, planting)}`;
}

function killingNightReason(crop: CropRecord, planting: Planting): string {
  return isColdTender(crop, planting)
    ? 'which is cold enough for frost to kill a tender plant set out'
    : 'which is colder than this plant can take set out';
}

/**
 * Finds the first night, from a day over the next few, that holds an outdoor plant-out. A tender
 * plant waits out a low at or below a floor just above freezing, which can still mean frost at
 * plant height. A frost-hardy one waits out a low at or below its stage's killing low.
 *
 * @returns null where no such night is forecast, or the space is not outdoors.
 */
function outdoorKillingNightFrom(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  from: CalendarDay,
): ForecastDay | null {
  if (context.space.exposure !== 'outdoor') return null;
  if (isColdTender(crop, planting)) {
    return firstNightIn(
      context,
      OUTDOOR_TENDER_PLANT_OUT_NIGHTS,
      (low) => low <= OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C,
      from,
    );
  }
  const tolerance = frostToleranceAtStage(crop, planting);
  if (!killedByAHardFreeze(tolerance)) return null;
  const killingLow = killingLowC(tolerance);
  return firstNightIn(context, OUTDOOR_HARDY_PLANT_OUT_NIGHTS, (low) => low <= killingLow, from);
}

export function warmNightsNote(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): HeldReason | null {
  return heldByColdGreenhouseNights(context, crop, planting)
    ? { kind: 'plant_out_waits_for_warm_nights' }
    : null;
}

export function heldByColdGreenhouseNights(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): boolean {
  return (
    isUnheated(context.space) &&
    isColdTender(crop, planting) &&
    !onAnOpenTransplantCard(context, planting) &&
    unheatedGreenhouseColdHold(context) !== null
  );
}

function onAnOpenTransplantCard(context: GenerationContext, planting: Planting): boolean {
  return context.openTasks.some(
    (task) =>
      task.planting_id === planting.id &&
      familyOf(templateIdOf(task)) === 'transplant' &&
      lastUsableDate(task) >= context.today,
  );
}

export function warmNightsFromWithin(context: GenerationContext, days: number): CalendarDay | null {
  const starts = Array.from({ length: days }, (_, offset) =>
    formatIsoDate(addDays(parseIsoDate(context.today), offset + 1)),
  );
  return starts.find((from) => warmToTheForecastEnd(context, from)) ?? null;
}

function warmToTheForecastEnd(context: GenerationContext, from: CalendarDay): boolean {
  const forecastEnd = formatIsoDate(
    addDays(parseIsoDate(context.today), FORECAST_HORIZON_DAYS - 1),
  );
  const nights = [...context.forecast.days.narrowedTo(from, forecastEnd).inDateOrder()];
  return (
    nights.length > 0 &&
    nights.every((day) => day.temperature_min_c >= TENDER_PLANT_OUT_MIN_NIGHT_C)
  );
}

/**
 * Gives the reason a tender plant waits to go into an unheated greenhouse: a night in the coming
 * week colder than the usual advice to wait for nights above 50 F.
 *
 * @returns null where no such night is forecast.
 */
function unheatedGreenhouseColdHold(context: GenerationContext): string | null {
  const cold = firstNightIn(context, DAYS_PER_WEEK, (low) => low < TENDER_PLANT_OUT_MIN_NIGHT_C);
  return cold === null
    ? null
    : `${coldNightLow(context, cold)}, and an unheated greenhouse stays that cold at night, which is too cold for a tender plant to go out`;
}

function firstNightIn(
  context: GenerationContext,
  nights: number,
  tooCold: (lowC: number) => boolean,
  from: CalendarDay = context.today,
): ForecastDay | null {
  const ahead = context.forecast.days.narrowedTo(
    from,
    formatIsoDate(addDays(parseIsoDate(from), nights - 1)),
  );
  return [...ahead.inDateOrder()].find((day) => tooCold(day.temperature_min_c)) ?? null;
}

export function frostHoldsPlantOutOn(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  day: Date,
): boolean {
  return outdoorKillingNightFrom(context, crop, planting, formatIsoDate(day)) !== null;
}

function coldNightLow(context: GenerationContext, day: ForecastDay): string {
  return `the forecast low on ${day.date} is ${stated(context, day.temperature_min_c, 'C')}`;
}
