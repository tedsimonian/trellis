import { type CropHeat, type CropRecord } from '@trellis/crop-schema/pure';
import { standsInTheOutdoorForecast, type ForecastDay, type StageKey } from '@trellis/domain';
import { type GenerationContext } from '../context.js';
import { firstHeatRun, HEAT_RUN_LOOKAHEAD_DAYS } from '../heat-run.js';
import { type HoldDecision, daysAhead, stated, todaysForecast } from './builder.js';
const EMERGES_AS: StageKey = 'seedling';

function seedlingHeat(context: GenerationContext, crop: CropRecord): CropHeat | null {
  const { heat } = crop;
  if (heat === null || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  return heat.stages_at_risk.includes(EMERGES_AS) ? heat : null;
}

function seedlingHeatHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  const heat = seedlingHeat(context, crop);
  if (heat === null) return null;
  const run = firstHeatRun(context.forecast.days, heat);
  if (run === null || daysAhead(context, run.startsOn) > HEAT_RUN_LOOKAHEAD_DAYS) return null;
  const onset = stated(context, heat.day_max_temp_c.min, 'C');
  return {
    reason: `a run of ${String(run.days)} days at or above ${onset} starts on ${run.startsOn}, and this crop's seedlings suffer in that heat`,
    note: { kind: 'sowing_waits_for_cooler_days' },
    said: `a hot spell at or above ${onset} is forecast, and seedlings sown now would suffer in it`,
  };
}

function hottestSowingDay(context: GenerationContext, limit: number): ForecastDay | null {
  let day = todaysForecast(context);
  for (let ahead = 0; day !== undefined && ahead <= HEAT_RUN_LOOKAHEAD_DAYS; ahead += 1) {
    if (day.temperature_max_c >= limit) return day;
    day = context.forecast.days.dayAfter(day.date);
  }
  return null;
}

function tooHotToSowHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  const limit = crop.sowing.soil_temp_germination_max_c;
  if (limit === undefined || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  const day = hottestSowingDay(context, limit);
  if (day === null) return null;
  return {
    reason: `the forecast high of ${stated(context, day.temperature_max_c, 'C')} on ${day.date} is at or above the ${stated(context, limit, 'C')} the hottest soil this crop's seed germinates in`,
    note: { kind: 'sowing_waits_for_cooler_days' },
    said: `it's too hot to sow this now, with highs of ${stated(context, day.temperature_max_c, 'C')} forecast`,
  };
}

export function sowingHeatHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  return seedlingHeatHold(context, crop) ?? tooHotToSowHold(context, crop);
}
