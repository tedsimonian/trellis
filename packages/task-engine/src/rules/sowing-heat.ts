import { type CropHeat, type CropRecord } from '@trellis/crop-schema/pure';
import {
  differenceInDays,
  parseIsoDate,
  standsInTheOutdoorForecast,
  type CalendarDay,
  type ForecastDay,
  type StageKey,
} from '@trellis/domain';
import { type GenerationContext } from '../context.js';
import { firstHeatRun, HEAT_RUN_LOOKAHEAD_DAYS } from '../heat-run.js';
import { type HoldDecision, stated } from './builder.js';
const EMERGES_AS: StageKey = 'seedling';

function seedlingHeat(context: GenerationContext, crop: CropRecord): CropHeat | null {
  const { heat } = crop;
  if (heat === null || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  return heat.stages_at_risk.includes(EMERGES_AS) ? heat : null;
}

function seedlingHeatHold(
  context: GenerationContext,
  crop: CropRecord,
  from: CalendarDay,
): HoldDecision | null {
  const heat = seedlingHeat(context, crop);
  if (heat === null) return null;
  const { days } = context.forecast;
  const run = firstHeatRun(days.narrowedTo(from, days.lastDateHeld() ?? from), heat);
  if (run === null) return null;
  if (differenceInDays(parseIsoDate(from), parseIsoDate(run.startsOn)) > HEAT_RUN_LOOKAHEAD_DAYS) {
    return null;
  }
  const onset = stated(context, heat.day_max_temp_c.min, 'C');
  return {
    reason: `a run of ${String(run.days)} days at or above ${onset} starts on ${run.startsOn}, and this crop's seedlings suffer in that heat`,
    note: { kind: 'sowing_waits_for_cooler_days' },
    said: `a hot spell at or above ${onset} is forecast, and seedlings sown now would suffer in it`,
  };
}

function hottestSowingDay(
  context: GenerationContext,
  limit: number,
  from: CalendarDay,
): ForecastDay | null {
  let day = context.forecast.days.on(from);
  for (let ahead = 0; day !== undefined && ahead <= HEAT_RUN_LOOKAHEAD_DAYS; ahead += 1) {
    if (day.soil_temperature_c !== null && day.soil_temperature_c >= limit) return day;
    day = context.forecast.days.dayAfter(day.date);
  }
  return null;
}

function tooHotToSowHold(
  context: GenerationContext,
  crop: CropRecord,
  from: CalendarDay,
): HoldDecision | null {
  const limit = crop.sowing.soil_temp_germination_max_c;
  if (limit === undefined || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  const day = hottestSowingDay(context, limit, from);
  const soilC = day?.soil_temperature_c;
  if (day === null || soilC === null || soilC === undefined) return null;
  const soil = stated(context, soilC, 'C');
  return {
    reason: `the forecast soil temperature of ${soil} on ${day.date} is at or above the ${stated(context, limit, 'C')} the hottest soil this crop's seed germinates in`,
    note: { kind: 'sowing_waits_for_cooler_days' },
    said: `it's too hot to sow this now, with soil at ${soil} forecast`,
  };
}

export function sowingHeatHoldFrom(
  context: GenerationContext,
  crop: CropRecord,
  from: CalendarDay,
): HoldDecision | null {
  return seedlingHeatHold(context, crop, from) ?? tooHotToSowHold(context, crop, from);
}

export function sowingHeatHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  return sowingHeatHoldFrom(context, crop, context.today);
}
