import { HEADLINE_MAX_CHARS, lastUsableDate } from '@trellis/domain';
import { passDay, type GenerationContext, type ResolvedPlanting } from '../context.js';
import { consistencyFaultsAtStage, namePhrase } from '../crop-copy.js';
import { containerKey, cropInContainerKey } from '../subject.js';
import { familyOf, templateIdOf, type TemplateId } from '../templates.js';
import { PLANTING_IDS_SLOT, plantingIdsWateredBy } from '../watering.js';
import { windowFor } from '../family-window-limits.js';
import {
  type Builder,
  containerLabel,
  type DueWatering,
  push,
  type WaterFacts,
  type WateringFamily,
  weatherRowKey,
} from './builder.js';
import {
  pushWaterGreenhouse,
  pushWaterIndoor,
  pushWaterOutdoor,
  sensorRainObservations,
} from './water.js';

type OutdoorOrGreenhouse = Exclude<WateringFamily, 'water.indoor'>;

const PLANTER_ROUND_TEMPLATES: Readonly<Record<OutdoorOrGreenhouse, TemplateId>> = {
  'water.outdoor': 'water.outdoor.planters',
  'water.greenhouse': 'water.greenhouse.planters',
};

const SINGLE_PUSH: Readonly<
  Record<WateringFamily, (builder: Builder, resolved: ResolvedPlanting, facts: WaterFacts) => void>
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

function roundObservations(
  context: GenerationContext,
  family: WateringFamily,
  due: readonly DueWatering[],
): string[] {
  if (family !== 'water.outdoor') return [];
  const observed = due.flatMap(({ facts }) => sensorRainObservations(context, facts.rainFell));
  return [...new Set(observed)].sort();
}

function allBeforeShoots(due: readonly DueWatering[]): boolean {
  return due.every(({ resolved }) => resolved.planting.current_stage_key === 'sown');
}

const PLANTER_HEADLINE_FRAME_CHARS = 'Water the '.length;
const PLANTER_HEADLINE_MAX_CHARS = HEADLINE_MAX_CHARS - PLANTER_HEADLINE_FRAME_CHARS;
const PLANTER_HEADLINE_FALLBACKS: Readonly<Record<OutdoorOrGreenhouse, string>> = {
  'water.outdoor': 'planters outside',
  'water.greenhouse': 'greenhouse planters',
};

function planterHeadlineNames(family: OutdoorOrGreenhouse, crops: readonly string[]): string {
  const phrase = `${namePhrase(crops)} planters`;
  return phrase.length <= PLANTER_HEADLINE_MAX_CHARS ? phrase : PLANTER_HEADLINE_FALLBACKS[family];
}

function pushPlanterRound(
  builder: Builder,
  family: OutdoorOrGreenhouse,
  due: readonly DueWatering[],
): void {
  const { context } = builder;
  const [first] = due;
  if (first === undefined) return;
  const bounds = windowFor(family, passDay(context), 1);
  const templateId = PLANTER_ROUND_TEMPLATES[family];
  const names = new Set(due.map(({ resolved }) => resolved.crop.common_name.toLowerCase()));
  push(builder, {
    planting_id: first.resolved.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: namePhrase([...names]),
      headline_names: planterHeadlineNames(family, [...names]),
      [PLANTING_IDS_SLOT]: due.map(({ resolved }) => resolved.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.task_cadence_days', 'container.depth_cm'],
      crop_version: first.resolved.crop.version,
      weather_rows: roundWeatherRows(context, family, due),
      observations: roundObservations(context, family, due),
      precondition: `${String(due.length)} planters are due, each on a cadence its own depth sets`,
    },
  });
}

const BED_ROUND_TEMPLATES: Readonly<Record<OutdoorOrGreenhouse, TemplateId>> = {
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
    due.flatMap(({ resolved }) =>
      consistencyFaultsAtStage(resolved.crop, resolved.planting.current_stage_key),
    ),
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
        ? cropInContainerKey(one.resolved.planting)
        : containerKey(one.resolved.planting);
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
): TemplateId {
  return faultNames === null ? BED_ROUND_TEMPLATES[family] : 'water.outdoor.bed_mixed_keep_it_even';
}

function bedRoundCropFields(family: WateringFamily, lead: DueWatering): string[] {
  const leadFaults = bedFaultNames(family, [lead]);
  return [...lead.facts.figureFields, ...(leadFaults === null ? [] : ['water.consistency_faults'])];
}

function pushBedRound(builder: Builder, family: WateringFamily, due: readonly DueWatering[]): void {
  const lead = thirstiest(due);
  const crops = new Set(due.map(({ resolved }) => resolved.crop.slug));
  if (crops.size === 1 || family === 'water.indoor') {
    SINGLE_PUSH[family](builder, lead.resolved, lead.facts);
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
  const names = new Map(due.map(({ resolved }) => [resolved.crop.slug, resolved.crop.common_name]));
  const label = containerLabel(context, lead.resolved.planting.container_id);
  const depth = Number(lead.facts.needOverCadence.toFixed(1));
  push(builder, {
    planting_id: lead.resolved.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: bedNames([...names.values()], label),
      container_label: label,
      water_depth: depth,
      water_per_area: depth,
      ...(faultNames === null ? {} : { fault_names: faultNames }),
      [PLANTING_IDS_SLOT]: due.map(({ resolved }) => resolved.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: bedRoundCropFields(family, lead),
      crop_version: lead.resolved.crop.version,
      weather_rows: roundWeatherRows(context, family, due),
      observations: roundObservations(context, family, due),
      precondition: `${String(cropCount)} crops share this bed and are all due, sized for the one that needs the most`,
    },
  });
}

const TRAY_HEADLINE_FRAME_CHARS = 'Water the  indoors'.length;
const TRAY_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - TRAY_HEADLINE_FRAME_CHARS;
const TRAY_NAMES_FALLBACK = 'plants';

function trayNames(crops: readonly string[]): string {
  const phrase = namePhrase(crops);
  return phrase.length <= TRAY_NAMES_MAX_CHARS ? phrase : TRAY_NAMES_FALLBACK;
}

function trayRoundTemplateId(due: readonly DueWatering[]): TemplateId {
  return allBeforeShoots(due) ? 'water.indoor.trays_before_shoots' : 'water.indoor.trays';
}

function pushTrayRound(builder: Builder, due: readonly DueWatering[]): void {
  const { context } = builder;
  const lead = thirstiest(due);
  const bounds = windowFor('water.indoor', passDay(context), 1);
  const names = new Set(due.map(({ resolved }) => resolved.crop.common_name.toLowerCase()));
  const templateId = trayRoundTemplateId(due);
  push(builder, {
    planting_id: lead.resolved.planting.id,
    family: 'water.indoor',
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: trayNames([...names]),
      [PLANTING_IDS_SLOT]: due.map(({ resolved }) => resolved.planting.id).join(','),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`stages.${lead.resolved.planting.current_stage_key}.task_cadence_days`],
      crop_version: lead.resolved.crop.version,
      weather_rows: [],
      observations: [],
      precondition: `${String(due.length)} pots or trays are due on the same day, and they sit side by side indoors`,
    },
  });
}

function onAnOpenCard(context: GenerationContext, planter: DueWatering): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(templateIdOf(task)) === planter.family &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(planter.resolved.planting.id),
  );
}

function duePlanters(builder: Builder, family: WateringFamily): readonly DueWatering[] {
  return builder.watering.filter(
    (one) => one.family === family && one.inAPlanter && one.resting !== true,
  );
}

function plantersToAsk(builder: Builder, family: OutdoorOrGreenhouse): readonly DueWatering[] {
  const due = duePlanters(builder, family);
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
  const containers = new Set(due.map(({ resolved }) => containerKey(resolved.planting)));
  const asked = new Set(due.map(({ resolved }) => resolved.planting.id));
  const sharing = builder.watering.filter(
    (one) =>
      one.resting === true &&
      one.family === family &&
      containers.has(containerKey(one.resolved.planting)) &&
      !asked.has(one.resolved.planting.id),
  );
  if (sharing.length === 0) return due;
  const pulledIn = new Set(sharing.map(({ resolved }) => resolved.planting.id));
  const kept = builder.held.filter(
    (one) => one.family !== family || !pulledIn.has(one.planting_id),
  );
  builder.held.splice(0, builder.held.length, ...kept);
  return [...due, ...sharing];
}

function askForPlanters(builder: Builder, family: OutdoorOrGreenhouse): void {
  const due = plantersToAsk(builder, family);
  const [first] = due;
  if (first === undefined) return;
  const places = new Set(due.map(({ resolved }) => cropInContainerKey(resolved.planting)));
  if (places.size === 1) {
    SINGLE_PUSH[family](builder, first.resolved, first.facts);
  } else {
    pushPlanterRound(builder, family, due);
  }
}

function askForBeds(builder: Builder, family: OutdoorOrGreenhouse): void {
  for (const due of bedsToAsk(builder, family)) pushBedRound(builder, family, due);
}

function askForIndoor(builder: Builder): void {
  const freshBeds = bedsToAsk(builder, 'water.indoor')
    .filter((bed) => !bed.some((one) => onAnOpenCard(builder.context, one)))
    .flat();
  const freshPlanters = duePlanters(builder, 'water.indoor').filter(
    (one) => !onAnOpenCard(builder.context, one),
  );
  const due = [
    ...withPlantsSharingThePlanter(builder, 'water.indoor', freshPlanters),
    ...freshBeds,
  ];
  const places = new Set(due.map(({ resolved }) => cropInContainerKey(resolved.planting)));
  if (places.size === 0) return;
  if (places.size > 1) {
    pushTrayRound(builder, due);
    return;
  }
  const lead = thirstiest(due);
  SINGLE_PUSH['water.indoor'](builder, lead.resolved, lead.facts);
}

export function ruleWaterRounds(builder: Builder): void {
  const before = builder.candidates.length;
  askForIndoor(builder);
  for (const family of Object.keys(PLANTER_ROUND_TEMPLATES) as OutdoorOrGreenhouse[]) {
    askForPlanters(builder, family);
    askForBeds(builder, family);
  }
  if (builder.waterSlot === null) return;
  const rounds = builder.candidates.splice(before);
  builder.candidates.splice(builder.waterSlot, 0, ...rounds);
}
