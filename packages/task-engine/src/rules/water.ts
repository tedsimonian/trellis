import { type CropRecord, type CropStage } from '@trellis/crop-schema/pure';
import {
  addDays,
  DAYS_PER_WEEK,
  differenceInDays,
  type ForecastSpan,
  formatIsoDate,
  HEADLINE_MAX_CHARS,
  isFreezing,
  lastUsableDate,
  parseIsoDate,
  type Planting,
  rainBefore,
  RECENT_RAIN_DAYS,
  REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY,
} from '@trellis/domain';
import { silencingField } from '../confidence.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import {
  consistencyFaultPhraseAtStage,
  consistencyFaultsAtStage,
  namePhrase,
} from '../crop-copy.js';
import { isUnderCover } from '../stage.js';
import { containerKey, cropInContainerKey, plantingsWateredWith } from '../subject.js';
import { familyOf } from '../templates.js';
import {
  lastWateredAcross,
  mixDepthCm,
  planterCadenceDays,
  PLANTING_IDS_SLOT,
  plantingIdsWateredBy,
} from '../watering.js';
import { windowFor } from '../window-band.js';
import {
  type Builder,
  containerLabel,
  containerOf,
  type DueWatering,
  growsInAPlanter,
  type HoldDecision,
  hold,
  push,
  type RainFell,
  stageWanting,
  stated,
  todaysForecast,
  type WaterFacts,
  type WateringFamily,
  weatherRowKey,
} from './builder.js';

/** Cool, wet weather asks for half the stated water at least and a desert summer for twice at most, so one forecast cannot swing a card far. */
const WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE = { min: 0.5, max: 2 } as const;

const GENERAL_VEGETABLE_WATER_MM_PER_WEEK = 25.4;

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
): { templateId: string; faultNames: string | null } {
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

function rainFellOverCadence(context: GenerationContext, cadence: number): RainFell {
  const days = Math.min(cadence, RECENT_RAIN_DAYS);
  if (!rainReaches(context)) return { mm: 0, days };
  return { mm: rainBefore(context.forecast, context.today, days), days };
}

function evapotranspirationScale(context: GenerationContext, horizon: ForecastSpan): number {
  if (context.space.exposure !== 'outdoor' || horizon.meanEvapotranspirationMm === null) return 1;
  const { min, max } = WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE;
  const ratio = horizon.meanEvapotranspirationMm / REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY;
  return Math.min(max, Math.max(min, ratio));
}

function cadenceFor(context: GenerationContext, planting: Planting, stageCadence: number): number {
  const container = containerOf(context, planting);
  if (container?.kind !== 'container') return stageCadence;
  return planterCadenceDays(stageCadence, mixDepthCm(container));
}

function weeklyNeedMm(crop: CropRecord, stage: CropStage, generalBand: boolean): number {
  return generalBand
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
  const cadence = cadenceFor(context, planting, stage.task_cadence_days);
  const horizon = wateringHorizon(context, cadence);
  const figureFields = [
    'water.water_mm_per_week',
    `stages.${planting.current_stage_key}.water_mm_per_week`,
  ];
  const generalBand = silencingField(crop, figureFields) !== null;
  const needMm = weeklyNeedMm(crop, stage, generalBand) * evapotranspirationScale(context, horizon);
  return {
    cadence,
    figureFields: generalBand ? [] : figureFields,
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
    note: { kind: 'rain_fell', days: facts.rainFell.days, forecast_days: forecastDays },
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

function outdoorWaterFacts(context: GenerationContext, item: ResolvedPlanting): WaterFacts | null {
  const { crop, planting } = item;
  if (context.space.exposure !== 'outdoor') return null;
  if (isUnderCover(crop, planting)) return null;
  return waterFactsWanted(context, crop, planting);
}

export function ruleWaterOutdoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const facts = outdoorWaterFacts(context, item);
  if (facts === null) return;

  const held = waterOutdoorHold(context, crop, planting, facts);
  if (held !== null) {
    hold(builder, 'water.outdoor', item, held.reason, { note: held.note, said: held.said });
    return;
  }
  giveWater(builder, item, 'water.outdoor', facts);
}

function wateringPrecondition(context: GenerationContext, facts: WaterFacts): string {
  const { cadence, needOverCadence } = facts;
  return rainReaches(context)
    ? `less than ${stated(context, needOverCadence, 'mm')} of rain in the next ${String(cadence)} days`
    : `this planting is under a roof, and this stage wants water every ${String(cadence)} days`;
}

function pushWaterOutdoor(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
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
      observations: [],
      precondition: wateringPrecondition(context, facts),
    },
  });
}

function giveWater(
  builder: Builder,
  item: ResolvedPlanting,
  family: WateringFamily,
  facts: WaterFacts,
): void {
  builder.watering.push({
    item,
    family,
    facts,
    inAPlanter: growsInAPlanter(builder.context, item.planting),
  });
  builder.waterSlot ??= builder.candidates.length;
}

function holdWatering(
  builder: Builder,
  family: WateringFamily,
  item: ResolvedPlanting,
  facts: WaterFacts,
  held: HoldDecision,
): void {
  hold(builder, family, item, held.reason, { note: held.note, said: held.said });
  if (growsInAPlanter(builder.context, item.planting)) {
    builder.watering.push({ item, family, facts, inAPlanter: true, resting: true });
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

export function ruleWaterIndoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (!isWateredByHand(context, crop, planting)) return;
  const facts = waterFactsWanted(context, crop, planting);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.indoor', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.indoor', item, facts, held);
    return;
  }
  giveWater(builder, item, 'water.indoor', facts);
}

function pushWaterIndoor(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('water.indoor', passDay(context), 1);

  push(builder, {
    planting_id: planting.id,
    family: 'water.indoor',
    rule_id: 'water.indoor.until_it_drains',
    template_id: 'water.indoor.until_it_drains',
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
  item: ResolvedPlanting,
): WaterFacts | null {
  const { crop, planting } = item;
  if (context.space.exposure !== 'greenhouse') return null;
  const stage = stageWanting(crop, planting, 'water');
  return stage === null ? null : waterFacts(context, crop, stage, planting);
}

export function ruleWaterGreenhouse(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const facts = greenhouseWaterFacts(context, item);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.greenhouse', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.greenhouse', item, facts, held);
    return;
  }
  giveWater(builder, item, 'water.greenhouse', facts);
}

function pushWaterGreenhouse(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('water.greenhouse', passDay(context), 1);
  const depth = Number(facts.needOverCadence.toFixed(1));
  const templateId = growsInAPlanter(context, planting)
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

const PLANTER_ROUND_TEMPLATES: Readonly<Record<WateringFamily, string>> = {
  'water.outdoor': 'water.outdoor.planters',
  'water.indoor': 'water.indoor.planters',
  'water.greenhouse': 'water.greenhouse.planters',
};

const SINGLE_PUSH: Readonly<
  Record<WateringFamily, (builder: Builder, item: ResolvedPlanting, facts: WaterFacts) => void>
> = {
  'water.outdoor': pushWaterOutdoor,
  'water.indoor': pushWaterIndoor,
  'water.greenhouse': pushWaterGreenhouse,
};

function roundWeatherRows(
  context: GenerationContext,
  family: WateringFamily,
  due: readonly DueWatering[],
): string[] {
  if (family !== 'water.outdoor') return [];
  const horizons = due.flatMap(({ facts }) => facts.horizon.datesHeld);
  return [...new Set(horizons)].map((date) => weatherRowKey(context, date));
}

function pushPlanterRound(
  builder: Builder,
  family: WateringFamily,
  due: readonly DueWatering[],
): void {
  const { context } = builder;
  const [first] = due;
  if (first === undefined) return;
  const bounds = windowFor(family, passDay(context), 1);
  const templateId = PLANTER_ROUND_TEMPLATES[family];
  const names = new Set(due.map(({ item }) => item.crop.common_name.toLowerCase()));
  push(builder, {
    planting_id: first.item.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: namePhrase([...names]),
      [PLANTING_IDS_SLOT]: due.map(({ item }) => item.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.task_cadence_days', 'container.depth_cm'],
      crop_version: first.item.crop.version,
      weather_rows: roundWeatherRows(context, family, due),
      observations: [],
      precondition: `${String(due.length)} planters are due, each on a cadence its own depth sets`,
    },
  });
}

const BED_ROUND_TEMPLATES: Readonly<Record<Exclude<WateringFamily, 'water.indoor'>, string>> = {
  'water.outdoor': 'water.outdoor.bed_mixed',
  'water.greenhouse': 'water.greenhouse.bed_mixed',
};

const BED_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Water '.length;

function bedNames(crops: readonly string[], containerLabel: string): string {
  const phrase = `the ${namePhrase(crops)}`;
  return phrase.length <= BED_NAMES_MAX_CHARS ? phrase : containerLabel;
}

function bedFaultNames(family: WateringFamily, due: readonly DueWatering[]): string | null {
  if (family !== 'water.outdoor') return null;
  const faults = new Set(
    due.flatMap(({ item }) => consistencyFaultsAtStage(item.crop, item.planting.current_stage_key)),
  );
  return faults.size === 0 ? null : namePhrase([...faults]);
}

function bedsToAsk(builder: Builder, family: WateringFamily): readonly (readonly DueWatering[])[] {
  const beds = new Map<string, DueWatering[]>();
  const due = builder.watering.filter(
    (one) => one.family === family && !one.inAPlanter && one.resting !== true,
  );
  for (const one of due) {
    const key =
      family === 'water.indoor'
        ? cropInContainerKey(one.item.planting)
        : containerKey(one.item.planting);
    beds.set(key, [...(beds.get(key) ?? []), one]);
  }
  return [...beds.values()];
}

function thirstiest(due: readonly DueWatering[]): DueWatering {
  return due.reduce((most, one) =>
    one.facts.needOverCadence > most.facts.needOverCadence ? one : most,
  );
}

function bedRoundTemplateId(
  family: Exclude<WateringFamily, 'water.indoor'>,
  faultNames: string | null,
): string {
  return faultNames === null ? BED_ROUND_TEMPLATES[family] : 'water.outdoor.bed_mixed_keep_it_even';
}

function bedRoundCropFields(due: readonly DueWatering[], faultNames: string | null): string[] {
  return [
    ...new Set(due.flatMap(({ facts }) => facts.figureFields)),
    ...(faultNames === null ? [] : ['water.consistency_faults']),
  ];
}

function pushBedRound(builder: Builder, family: WateringFamily, due: readonly DueWatering[]): void {
  const lead = thirstiest(due);
  const crops = new Set(due.map(({ item }) => item.crop.slug));
  if (crops.size === 1 || family === 'water.indoor') {
    SINGLE_PUSH[family](builder, lead.item, lead.facts);
    return;
  }
  pushMixedBedRound(builder, family, due, lead, crops.size);
}

function pushMixedBedRound(
  builder: Builder,
  family: Exclude<WateringFamily, 'water.indoor'>,
  due: readonly DueWatering[],
  lead: DueWatering,
  cropCount: number,
): void {
  const { context } = builder;
  const faultNames = bedFaultNames(family, due);
  const templateId = bedRoundTemplateId(family, faultNames);
  const bounds = windowFor(family, passDay(context), 1);
  const names = new Map(due.map(({ item }) => [item.crop.slug, item.crop.common_name]));
  const label = containerLabel(context, lead.item.planting.container_id);
  const depth = Number(lead.facts.needOverCadence.toFixed(1));
  push(builder, {
    planting_id: lead.item.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: bedNames([...names.values()], label),
      container_label: label,
      water_depth: depth,
      water_per_area: depth,
      ...(faultNames === null ? {} : { fault_names: faultNames }),
      [PLANTING_IDS_SLOT]: due.map(({ item }) => item.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: bedRoundCropFields(due, faultNames),
      crop_version: lead.item.crop.version,
      weather_rows: roundWeatherRows(context, family, due),
      observations: [],
      precondition: `${String(cropCount)} crops share this bed and are all due, sized for the one that needs the most`,
    },
  });
}

function onAnOpenCard(context: GenerationContext, planter: DueWatering): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(task.template_id) === planter.family &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(planter.item.planting.id),
  );
}

function plantersToAsk(builder: Builder, family: WateringFamily): readonly DueWatering[] {
  const due = builder.watering.filter(
    (one) => one.family === family && one.inAPlanter && one.resting !== true,
  );
  const fresh = due.filter((one) => !onAnOpenCard(builder.context, one));
  const asked = fresh.length === 0 ? due.slice(0, 1) : fresh;
  return withPlantsSharingThePlanter(builder, family, asked);
}

function withPlantsSharingThePlanter(
  builder: Builder,
  family: WateringFamily,
  due: readonly DueWatering[],
): readonly DueWatering[] {
  if (family === 'water.outdoor' || due.length === 0) return due;
  const containers = new Set(due.map(({ item }) => containerKey(item.planting)));
  const asked = new Set(due.map(({ item }) => item.planting.id));
  const sharing = builder.watering.filter(
    (one) =>
      one.resting === true &&
      one.family === family &&
      containers.has(containerKey(one.item.planting)) &&
      !asked.has(one.item.planting.id),
  );
  if (sharing.length === 0) return due;
  const pulledIn = new Set(sharing.map(({ item }) => item.planting.id));
  const kept = builder.held.filter(
    (one) => one.family !== family || !pulledIn.has(one.planting_id),
  );
  builder.held.splice(0, builder.held.length, ...kept);
  return [...due, ...sharing];
}

function askForPlanters(builder: Builder, family: WateringFamily): void {
  const due = plantersToAsk(builder, family);
  const [first] = due;
  if (first === undefined) return;
  const places = new Set(due.map(({ item }) => cropInContainerKey(item.planting)));
  if (places.size === 1) {
    SINGLE_PUSH[family](builder, first.item, first.facts);
  } else {
    pushPlanterRound(builder, family, due);
  }
}

export function ruleWaterRounds(builder: Builder): void {
  const before = builder.candidates.length;
  for (const family of Object.keys(PLANTER_ROUND_TEMPLATES) as WateringFamily[]) {
    askForPlanters(builder, family);
    for (const due of bedsToAsk(builder, family)) pushBedRound(builder, family, due);
  }
  if (builder.waterSlot === null) return;
  const rounds = builder.candidates.splice(before);
  builder.candidates.splice(builder.waterSlot, 0, ...rounds);
}
