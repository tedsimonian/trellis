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
import { firstHeatRun, HEAT_RUN_LOOKAHEAD_DAYS, type HeatRun } from '../heat-run.js';
import { type HoldDecision, stated } from './builder.js';
const EMERGES_AS: StageKey = 'seedling';

function seedlingHeat(context: GenerationContext, crop: CropRecord): CropHeat | null {
  const { heat } = crop;
  if (heat === null || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  return heat.stages_at_risk.includes(EMERGES_AS) ? heat : null;
}

function seedlingHeatRunFrom(
  context: GenerationContext,
  heat: CropHeat,
  from: CalendarDay,
): HeatRun | null {
  const { days } = context.forecast;
  const run = firstHeatRun(days.narrowedTo(from, days.lastDateHeld() ?? from), heat);
  if (run === null) return null;
  const ahead = differenceInDays(parseIsoDate(from), parseIsoDate(run.startsOn));
  return ahead > HEAT_RUN_LOOKAHEAD_DAYS ? null : run;
}

function seedlingHeatHold(
  context: GenerationContext,
  crop: CropRecord,
  from: CalendarDay,
): HoldDecision | null {
  const heat = seedlingHeat(context, crop);
  const run = heat === null ? null : seedlingHeatRunFrom(context, heat, from);
  if (heat === null || run === null) return null;
  const onset = stated(context, heat.day_max_temp_c.min, 'C');
  return {
    reason: `a run of ${String(run.days)} days at or above ${onset} starts on ${run.startsOn}, and this crop's seedlings suffer in that heat`,
    note: { kind: 'sowing_waits_for_cooler_days' },
    said: `a hot spell at or above ${onset} is forecast, and seedlings sown now would suffer in it`,
  };
}

function soilAtOrAbove(day: ForecastDay, limit: number): number | null {
  const soilC = day.soil_temperature_c;
  return soilC !== null && soilC >= limit ? soilC : null;
}

function hottestSowingDay(
  context: GenerationContext,
  limit: number,
  from: CalendarDay,
): { date: CalendarDay; soilC: number } | null {
  let day = context.forecast.days.on(from);
  for (let ahead = 0; day !== undefined && ahead <= HEAT_RUN_LOOKAHEAD_DAYS; ahead += 1) {
    const soilC = soilAtOrAbove(day, limit);
    if (soilC !== null) return { date: day.date, soilC };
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
  const hot = hottestSowingDay(context, limit, from);
  if (hot === null) return null;
  const soil = stated(context, hot.soilC, 'C');
  return {
    reason: `the forecast soil temperature of ${soil} on ${hot.date} is at or above the ${stated(context, limit, 'C')} the hottest soil this crop's seed germinates in`,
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
