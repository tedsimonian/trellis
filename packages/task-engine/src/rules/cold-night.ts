import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  DAYS_PER_WEEK,
  type ForecastDay,
  formatIsoDate,
  type FrostTolerance,
  type Planting,
} from '@trellis/domain';
import { type GenerationContext, passDay } from '../context.js';
import { isUnheated } from '../greenhouse.js';
import { stageFor, stated } from './builder.js';

// The coldest forecast night a tender plant goes into an unheated greenhouse in: decisions/0051.
const COLD_TENDER_PLANT_OUT_MIN_NIGHT_C = 10;

// The forecast low a tender plant is not planted outdoors at, and how many nights from tonight it looks: decisions/0059-outdoors-a-tender-plant-waits-out-a-frost-night.md.
const OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C = 2;
const OUTDOOR_TENDER_PLANT_OUT_NIGHTS = 3;
function isColdTender(crop: CropRecord, planting: Planting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'tender' || tolerance === 'very_tender';
}

export function coldNightHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): string | null {
  if (!isColdTender(crop, planting)) return null;
  if (isUnheated(context.space)) return unheatedGreenhouseColdHold(context);
  return context.space.exposure === 'outdoor' ? outdoorFrostHold(context) : null;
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

function outdoorFrostHold(context: GenerationContext): string | null {
  const frost = firstNightIn(
    context,
    OUTDOOR_TENDER_PLANT_OUT_NIGHTS,
    (low) => low <= OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C,
  );
  return frost === null
    ? null
    : `${coldNightLow(context, frost)}, which is cold enough for frost to kill a tender plant set out`;
}

function firstNightIn(
  context: GenerationContext,
  nights: number,
  tooCold: (lowC: number) => boolean,
): ForecastDay | null {
  const ahead = context.forecast.days.narrowedTo(
    context.today,
    formatIsoDate(addDays(passDay(context), nights - 1)),
  );
  return [...ahead.inDateOrder()].find((day) => tooCold(day.temperature_min_c)) ?? null;
}

function coldNightLow(context: GenerationContext, day: ForecastDay): string {
  return `the forecast low on ${day.date} is ${stated(context, day.temperature_min_c, 'C')}`;
}

export function frostToleranceAtStage(crop: CropRecord, planting: Planting): FrostTolerance {
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.frost_tolerance_at_stage ?? crop.suitability.frost_tolerance;
}
