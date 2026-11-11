import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  DAYS_PER_WEEK,
  type ForecastDay,
  formatIsoDate,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';
import { type GenerationContext } from '../context.js';
import { killedByAHardFreeze, killingLowC } from '../frost-anchor.js';
import { isUnheated } from '../greenhouse.js';
import { frostToleranceAtStage } from '../stage.js';
import { stated } from './builder.js';

// The coldest forecast night a tender plant goes into an unheated greenhouse in: decisions/0051.
const COLD_TENDER_PLANT_OUT_MIN_NIGHT_C = 10;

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

function unheatedGreenhouseColdHold(context: GenerationContext): string | null {
  const cold = firstNightIn(
    context,
    DAYS_PER_WEEK,
    (low) => low < COLD_TENDER_PLANT_OUT_MIN_NIGHT_C,
  );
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
