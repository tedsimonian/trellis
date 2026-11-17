import { type CropRecord, type CropStage } from '@trellis/crop-schema/pure';
import {
  addDays,
  DAYS_PER_WEEK,
  differenceInDays,
  type ForecastSpan,
  formatIsoDate,
  isFreezing,
  isPlanter,
  parseIsoDate,
  type Planting,
  rainBefore,
  RECENT_RAIN_DAYS,
  REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY,
  SUN_EVAPORATION_SCALE_BANDS,
} from '@trellis/domain';
import { silencingField } from '../confidence.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { consistencyFaultPhraseAtStage } from '../crop-copy.js';
import { isUnderCover, stageWanting } from '../stage.js';
import { plantingsWateredWith } from '../subject.js';
import { type TemplateId } from '../templates.js';
import { bedCadenceDays, lastWateredAcross, mixDepthCm, planterCadenceDays } from '../watering.js';
import { windowFor } from '../family-window-limits.js';
import {
  type Builder,
  containerLabel,
  containerOf,
  growsInAPlanter,
  type HoldDecision,
  hold,
  push,
  type RainFell,
  stated,
  todaysForecast,
  type WaterFacts,
  type WateringFamily,
  weatherRowKey,
} from './builder.js';

const WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE = { min: 0.5, max: 2 } as const;

const GENERAL_VEGETABLE_WATER_MM_PER_WEEK = 25.4;

const RAIN_SINCE_YESTERDAY_DAYS = 1;

const OUTDOOR_WATERING_TEMPLATES = {
  bed: { even: 'water.outdoor.keep_it_even', dry: 'water.outdoor.dry_spell' },
  planter: { even: 'water.outdoor.planter_keep_it_even', dry: 'water.outdoor.planter_dry_spell' },
} as const;

function rainReaches(context: GenerationContext): boolean {
  return context.space.shade_level !== 'heavy';
}

function wateringCopy(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): { templateId: TemplateId; faultNames: string | null } {
  const faultNames = consistencyFaultPhraseAtStage(crop, planting.current_stage_key);
  const templates =
    OUTDOOR_WATERING_TEMPLATES[growsInAPlanter(context, planting) ? 'planter' : 'bed'];
  const templateId = faultNames === null ? templates.dry : templates.even;
  return {
    templateId: rainReaches(context) ? templateId : `${templateId}.covered`,
    faultNames,
  };
}

function wateringHorizon(context: GenerationContext, cadence: number): ForecastSpan {
  const last = formatIsoDate(addDays(passDay(context), cadence - 1));
  const span = context.forecast.days.spanning(context.today, last);
  return rainReaches(context) ? span : { ...span, rainfallMm: 0 };
}

/**
 * Gives the rain that fell over a watering cadence, counting back no further than the days of past
 * rain the forecast feed reports.
 */
function rainFellOverCadence(context: GenerationContext, cadence: number): RainFell {
  const days = Math.min(cadence, RECENT_RAIN_DAYS);
  if (!rainReaches(context)) return { mm: 0, days, measuredBy: 'forecast' };
  return {
    mm: rainBefore(context.forecast, context.today, days),
    days,
    measuredBy: gaugeMeasuredAll(context, days) ? 'gauge' : 'forecast',
  };
}

function gaugeMeasuredAll(context: GenerationContext, days: number): boolean {
  return sensorRainDaysWithin(context, days).length === days;
}

/**
 * Scales an outdoor planting's water by the first band whose ceiling the space's sun hours are
 * under. Full sun is unscaled, and so is a space with no sun answer.
 */
function sunScale(context: GenerationContext): number {
  const hours = context.space.sun_hours_estimate;
  if (hours === undefined) return 1;
  return SUN_EVAPORATION_SCALE_BANDS.find((band) => hours < band.underHours)?.scale ?? 1;
}

/**
 * Scales an outdoor planting's stated weekly water by the forecast's evaporation against a mild
 * temperate summer day's, kept within a range so one forecast cannot swing a card far, then by the
 * space's sun. With no evaporation figure the reference rate stands in, so a part-sun space is
 * still scaled.
 */
function evapotranspirationScale(context: GenerationContext, horizon: ForecastSpan): number {
  if (context.space.exposure !== 'outdoor') return 1;
  const { min, max } = WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE;
  const meanMm = horizon.meanEvapotranspirationMm ?? REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY;
  const ratio = meanMm / REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY;
  return Math.min(max, Math.max(min, ratio)) * sunScale(context);
}

function cadenceFor(context: GenerationContext, planting: Planting, stageCadence: number): number {
  const container = containerOf(context, planting);
  if (container === undefined || !isPlanter(container.kind)) return stageCadence;
  return planterCadenceDays(stageCadence, mixDepthCm(container));
}

function bedDepthCm(context: GenerationContext, planting: Planting): number | null {
  const container = containerOf(context, planting);
  return container?.kind === 'plot' ? mixDepthCm(container) : null;
}

function weeklyNeedMm(crop: CropRecord, stage: CropStage, generalWaterFigure: boolean): number {
  return generalWaterFigure
    ? GENERAL_VEGETABLE_WATER_MM_PER_WEEK
    : (stage.water_mm_per_week ?? crop.water.water_mm_per_week.min);
}

function waterFacts(
  context: GenerationContext,
  crop: CropRecord,
  stage: CropStage,
  planting: Planting,
): WaterFacts | null {
  if (stage.task_cadence_days === undefined) return null;
  const stageCadence = cadenceFor(context, planting, stage.task_cadence_days);
  const stageHorizon = wateringHorizon(context, stageCadence);
  const figureFields = [
    'water.water_mm_per_week',
    `stages.${planting.current_stage_key}.water_mm_per_week`,
  ];
  const generalWaterFigure = silencingField(crop, figureFields) !== null;
  const needMm =
    weeklyNeedMm(crop, stage, generalWaterFigure) * evapotranspirationScale(context, stageHorizon);
  const cadence = bedCadenceDays(stageCadence, needMm, bedDepthCm(context, planting));
  const horizon = cadence === stageCadence ? stageHorizon : wateringHorizon(context, cadence);
  return {
    cadence,
    figureFields: generalWaterFigure ? [] : figureFields,
    needOverCadence: (needMm * cadence) / DAYS_PER_WEEK,
    horizon,
    rainFell: rainFellOverCadence(context, cadence),
  };
}

function waterFactsWanted(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): WaterFacts | null {
  const stage = stageWanting(crop, planting, 'water');
  return stage === null ? null : waterFacts(context, crop, stage, planting);
}

function daysSinceWatering(
  context: GenerationContext,
  family: WateringFamily,
  crop: CropRecord,
  planting: Planting,
): number | null {
  const byHand = isWateredByHand(context, crop, planting);
  const on = lastWateredAcross(
    plantingsWateredWith(context.space, planting.id, family).filter(
      (one) => isWateredByHand(context, crop, one) === byHand,
    ),
  );
  if (on === null) return null;
  return differenceInDays(parseIsoDate(on), passDay(context));
}

function wateredRecentlyHold(
  context: GenerationContext,
  family: WateringFamily,
  crop: CropRecord,
  planting: Planting,
  facts: WaterFacts,
): HoldDecision | null {
  const since = daysSinceWatering(context, family, crop, planting);
  if (since === null || since >= facts.cadence) return null;
  return {
    reason: `these plants were watered ${String(since)} days ago and this stage wants water every ${String(facts.cadence)} days`,
    note: { kind: 'watered_recently', days_ago: since, cadence_days: facts.cadence },
    said: `these plants were watered ${String(since)} days ago, so they do not need it yet`,
  };
}

function frozenGroundHold(context: GenerationContext): HoldDecision | null {
  const today = todaysForecast(context);
  if (today === undefined || !isFreezing({ value: today.temperature_max_c, unit: 'C' }))
    return null;
  return {
    reason: `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and watering at or below freezing does the plants no good`,
    said: "it's at or below freezing all day, so water would just freeze",
    note: null,
  };
}

function rainFellHold(context: GenerationContext, facts: WaterFacts): HoldDecision {
  const forecastDays = facts.horizon.rainfallMm > 0 ? facts.horizon.daysReached : 0;
  const fell = `${stated(context, facts.rainFell.mm, 'mm')} of rain fell in the last ${String(facts.rainFell.days)} days`;
  const ahead =
    forecastDays > 0
      ? ` and ${stated(context, facts.horizon.rainfallMm, 'mm')} is forecast over the next ${String(forecastDays)} days`
      : '';
  const need = stated(context, facts.needOverCadence, 'mm');
  return {
    reason: `${fell}${ahead}, which covers the ${need} this crop needs`,
    said: `${fell}${ahead}, which covers the ${need} these plants need`,
    note: {
      kind: 'rain_fell',
      measured_by: facts.rainFell.measuredBy,
      days: facts.rainFell.days,
      forecast_days: forecastDays,
    },
  };
}

function rainForecastHold(context: GenerationContext, facts: WaterFacts): HoldDecision {
  return {
    reason: `${stated(context, facts.horizon.rainfallMm, 'mm')} of rain is forecast over the next ${String(facts.horizon.daysReached)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} this crop needs`,
    said: `${stated(context, facts.horizon.rainfallMm, 'mm')} of rain is forecast over the next ${String(facts.horizon.daysReached)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} these plants need`,
    note: { kind: 'rain_covers_watering', forecast_days: facts.horizon.daysReached },
  };
}

function rainHold(context: GenerationContext, facts: WaterFacts): HoldDecision | null {
  if (facts.horizon.rainfallMm >= facts.needOverCadence) return rainForecastHold(context, facts);
  if (facts.rainFell.mm + facts.horizon.rainfallMm >= facts.needOverCadence) {
    return rainFellHold(context, facts);
  }
  return null;
}

function waterOutdoorHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  facts: WaterFacts,
): HoldDecision | null {
  return (
    frozenGroundHold(context) ??
    wateredRecentlyHold(context, 'water.outdoor', crop, planting, facts) ??
    rainHold(context, facts)
  );
}

function outdoorWaterFacts(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): WaterFacts | null {
  const { crop, planting } = resolved;
  if (context.space.exposure !== 'outdoor') return null;
  if (isUnderCover(crop, planting)) return null;
  return waterFactsWanted(context, crop, planting);
}

export function ruleWaterOutdoor(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const facts = outdoorWaterFacts(context, resolved);
  if (facts === null) return;

  const held = waterOutdoorHold(context, crop, planting, facts);
  if (held !== null) {
    hold(builder, 'water.outdoor', resolved, held.reason, { note: held.note, said: held.said });
    return;
  }
  giveWater(builder, resolved, 'water.outdoor', facts);
}

/**
 * Lists the days of the rain window a sensor measured. Their rain is already written into the
 * forecast's recent rain, so these only say which days a gauge measured.
 */
function sensorRainDaysWithin(context: GenerationContext, days: number): readonly string[] {
  if (!rainReaches(context)) return [];
  const from = formatIsoDate(addDays(parseIsoDate(context.today), -days));
  return (context.sensorRainDays ?? []).filter((date) => date >= from && date < context.today);
}

export function sensorRainObservations(context: GenerationContext, rainFell: RainFell): string[] {
  return sensorRainDaysWithin(context, rainFell.days).map((date) => `sensor:rain_mm:${date}`);
}

function gaugeClause(rainFell: RainFell): Readonly<Record<string, string>> {
  if (rainFell.measuredBy !== 'gauge') return {};
  const since =
    rainFell.days === RAIN_SINCE_YESTERDAY_DAYS
      ? 'yesterday'
      : `in the last ${String(rainFell.days)} days`;
  return {
    connective_weather_clause: `Your gauge didn't measure enough rain ${since}, and there isn't enough in the forecast.`,
  };
}

function wateringPrecondition(context: GenerationContext, facts: WaterFacts): string {
  const { cadence, needOverCadence } = facts;
  return rainReaches(context)
    ? `less than ${stated(context, needOverCadence, 'mm')} of rain in the next ${String(cadence)} days`
    : `this planting is under a roof, and this stage wants water every ${String(cadence)} days`;
}

export function pushWaterOutdoor(
  builder: Builder,
  resolved: ResolvedPlanting,
  facts: WaterFacts,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const { needOverCadence, horizon } = facts;

  const bounds = windowFor('water.outdoor', passDay(context), 1);
  const copy = wateringCopy(context, crop, planting);
  push(builder, {
    planting_id: planting.id,
    family: 'water.outdoor',
    rule_id: copy.templateId,
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...(growsInAPlanter(context, planting)
        ? {}
        : {
            water_depth: Number(needOverCadence.toFixed(1)),
            water_per_area: Number(needOverCadence.toFixed(1)),
          }),
      ...(copy.faultNames === null ? {} : { fault_names: copy.faultNames }),
      ...gaugeClause(facts.rainFell),
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        ...facts.figureFields,
        ...(copy.faultNames === null ? [] : ['water.consistency_faults']),
      ],
      crop_version: crop.version,
      weather_rows: horizon.datesHeld.map((date) => weatherRowKey(context, date)),
      observations: sensorRainObservations(context, facts.rainFell),
      precondition: wateringPrecondition(context, facts),
    },
  });
}

function giveWater(
  builder: Builder,
  resolved: ResolvedPlanting,
  family: WateringFamily,
  facts: WaterFacts,
): void {
  builder.watering.push({
    resolved,
    family,
    facts,
    inAPlanter: growsInAPlanter(builder.context, resolved.planting),
  });
  builder.waterSlot ??= builder.candidates.length;
}

function holdWatering(
  builder: Builder,
  family: WateringFamily,
  resolved: ResolvedPlanting,
  facts: WaterFacts,
  held: HoldDecision,
): void {
  hold(builder, family, resolved, held.reason, { note: held.note, said: held.said });
  if (growsInAPlanter(builder.context, resolved.planting)) {
    builder.watering.push({ resolved, family, facts, inAPlanter: true, resting: true });
  }
}

function isWateredByHand(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): boolean {
  if (context.space.exposure === 'indoor') return true;
  return context.space.exposure === 'outdoor' && isUnderCover(crop, planting);
}

export function ruleWaterIndoor(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  if (!isWateredByHand(context, crop, planting)) return;
  const facts = waterFactsWanted(context, crop, planting);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.indoor', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.indoor', resolved, facts, held);
    return;
  }
  giveWater(builder, resolved, 'water.indoor', facts);
}

export function pushWaterIndoor(
  builder: Builder,
  resolved: ResolvedPlanting,
  facts: WaterFacts,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const bounds = windowFor('water.indoor', passDay(context), 1);
  const templateId: TemplateId =
    planting.current_stage_key === 'sown'
      ? 'water.indoor.until_it_drains_before_shoots'
      : 'water.indoor.until_it_drains';

  push(builder, {
    planting_id: planting.id,
    family: 'water.indoor',
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`stages.${planting.current_stage_key}.task_cadence_days`],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing outside reaches this planting, and this stage wants water every ${String(facts.cadence)} days`,
    },
  });
}

function greenhouseWaterFacts(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): WaterFacts | null {
  const { crop, planting } = resolved;
  if (context.space.exposure !== 'greenhouse') return null;
  const stage = stageWanting(crop, planting, 'water');
  return stage === null ? null : waterFacts(context, crop, stage, planting);
}

export function ruleWaterGreenhouse(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const facts = greenhouseWaterFacts(context, resolved);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.greenhouse', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.greenhouse', resolved, facts, held);
    return;
  }
  giveWater(builder, resolved, 'water.greenhouse', facts);
}

export function pushWaterGreenhouse(
  builder: Builder,
  resolved: ResolvedPlanting,
  facts: WaterFacts,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const bounds = windowFor('water.greenhouse', passDay(context), 1);
  const depth = Number(facts.needOverCadence.toFixed(1));
  const templateId: TemplateId = growsInAPlanter(context, planting)
    ? 'water.greenhouse.planter'
    : 'water.greenhouse.under_cover';

  push(builder, {
    planting_id: planting.id,
    family: 'water.greenhouse',
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...(templateId === 'water.greenhouse.planter'
        ? {}
        : { water_depth: depth, water_per_area: depth }),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [...facts.figureFields],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing outside reaches this planting, so the ${stated(context, facts.needOverCadence, 'mm')} it wants over ${String(facts.cadence)} days has to be given`,
    },
  });
}
