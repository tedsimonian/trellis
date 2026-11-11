import { fieldConfidence, type CropRecord, type CropStage } from '@trellis/crop-schema/pure';
import {
  addDays,
  HEADLINE_MAX_CHARS,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  type SlotValue,
  WINDOW_BOUNDS_BY_FAMILY,
  HOURS_PER_DAY,
} from '@trellis/domain';
import { passDay, type GenerationContext, type ResolvedPlanting } from '../context.js';
import { firstRipenessCue, namePhrase, ripenessDetail } from '../crop-copy.js';
import { harvestTakesTheWholePlant, standingOn, stageFor, stageWanting } from '../stage.js';
import {
  CUT_WHOLE_HARVEST_TEMPLATE,
  DEFAULT_HARVEST_TEMPLATE,
  HARVEST_ROUND_TEMPLATE,
  HARVEST_TEMPLATE_BY_CATEGORY,
  LIFT_WHOLE_HARVEST_TEMPLATE,
  WHOLE_PLANT_HARVEST_TEMPLATES,
  familyOf,
  type TemplateId,
  templateIdOf,
} from '../templates.js';
import { PLANTING_IDS_SLOT, plantingIdsWateredBy } from '../watering.js';
import { windowFor } from '../window-band.js';
import { stillWorthPickingIsAsked } from './ask-if-finished.js';
import { containerLabel, push, type Builder } from './builder.js';

function harvestWindow(crop: CropRecord): { days: number; citable: boolean } {
  // No source publishes a home-garden picking period in days, so this figure is a curator estimate.
  const citable = fieldConfidence(crop.harvest, 'harvest_window_days') !== 'low';
  const floorDays = WINDOW_BOUNDS_BY_FAMILY.harvest.minHours / HOURS_PER_DAY;
  return { days: citable ? crop.harvest.harvest_window_days.min : floorDays, citable };
}

function ripenessSlots(crop: CropRecord): Record<string, SlotValue> {
  return {
    ripeness_cue: firstRipenessCue(crop),
    ripeness_detail: ripenessDetail(crop),
  };
}

export function onAnOpenHarvestCard(context: GenerationContext, item: ResolvedPlanting): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(templateIdOf(task)) === 'harvest' &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(item.planting.id),
  );
}

const HARVEST_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Harvest the '.length;

function harvestNames(crops: readonly CropRecord[]): string {
  const names = crops.map((crop) => crop.common_name.toLowerCase());
  const all = namePhrase(names);
  if (all.length <= HARVEST_NAMES_MAX_CHARS) return all;
  for (let shown = names.length - 1; shown >= 1; shown -= 1) {
    const phrase = `${names.slice(0, shown).join(', ')} and ${String(names.length - shown)} more`;
    if (phrase.length <= HARVEST_NAMES_MAX_CHARS) return phrase;
  }
  return `${String(names.length)} crops`;
}

function harvestDetails(crops: readonly CropRecord[]): string {
  return crops.map((crop) => `${crop.common_name}: ${firstRipenessCue(crop)}`).join('\n');
}

function pushHarvestRound(builder: Builder, ready: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const [first] = ready;
  if (first === undefined) return;
  const crops = [...new Map(ready.map(({ crop }) => [crop.slug, crop])).values()];
  const windows = crops.map(harvestWindow);
  const bounds = windowFor('harvest', passDay(context), Math.min(...windows.map((w) => w.days)));
  push(builder, {
    planting_id: first.planting.id,
    family: 'harvest',
    rule_id: HARVEST_ROUND_TEMPLATE,
    template_id: HARVEST_ROUND_TEMPLATE,
    slot_values: {
      plant_names: harvestNames(crops),
      [PLANTING_IDS_SLOT]: ready.map(({ planting }) => planting.id).join(','),
      ripeness_details: harvestDetails(crops),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(windows.every((w) => w.citable) ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: first.crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the crops are at a usable size',
    },
  });
}

function harvestTemplateOf(crop: CropRecord): TemplateId {
  if (harvestTakesTheWholePlant(crop)) {
    return crop.harvest.harvest_method === 'single_cut'
      ? CUT_WHOLE_HARVEST_TEMPLATE
      : LIFT_WHOLE_HARVEST_TEMPLATE;
  }
  return HARVEST_TEMPLATE_BY_CATEGORY[crop.crop_category] ?? DEFAULT_HARVEST_TEMPLATE;
}

function pushHarvestOf(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const window = harvestWindow(crop);
  const bounds = windowFor('harvest', passDay(context), window.days);
  const template = harvestTemplateOf(crop);
  push(builder, {
    planting_id: planting.id,
    family: 'harvest',
    rule_id: template,
    template_id: template,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...ripenessSlots(crop),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(window.citable ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the crop is at a usable size',
    },
  });
}

// How often a space is picked, and which crops join a round early: decisions/0062.
const HARVEST_LOOKAHEAD_DAYS = 3;

function isHarvestStage(stage: CropStage | undefined): boolean {
  return stage?.actions.includes('harvest') === true;
}

function ripensOn(
  crop: CropRecord,
  stage: CropStage | undefined,
  enteredOn: string,
): string | null {
  const shortest = stage?.typical_duration_days?.min;
  const next = crop.stages[crop.stages.findIndex((held) => held === stage) + 1];
  if (shortest === undefined || !isHarvestStage(next)) return null;
  return formatIsoDate(addDays(parseIsoDate(enteredOn), shortest));
}

function fallsAfterAndWithin(ripeOn: string | null, today: string, later: string): boolean {
  return ripeOn !== null && today < ripeOn && ripeOn <= later;
}

function readyWithinTheLookahead(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  if (planting.status !== 'active' || harvestTakesTheWholePlant(crop)) return false;
  const later = formatIsoDate(addDays(parseIsoDate(context.today), HARVEST_LOOKAHEAD_DAYS));
  const standing = standingOn(crop, planting, later);
  const stage = stageFor(crop, standing.stageKey);
  if (isHarvestStage(stage)) return true;
  return fallsAfterAndWithin(ripensOn(crop, stage, standing.enteredOn), context.today, later);
}

function harvestedLately(context: GenerationContext): boolean {
  const since = formatIsoDate(addDays(parseIsoDate(context.today), -HARVEST_LOOKAHEAD_DAYS));
  return (context.cardsThisWeek ?? []).some(
    (task) =>
      familyOf(templateIdOf(task)) === 'harvest' &&
      !WHOLE_PLANT_HARVEST_TEMPLATES.has(templateIdOf(task)) &&
      formatIsoDate(task.window_start) > since,
  );
}

export function ruleHarvest(builder: Builder, items: readonly ResolvedPlanting[]): void {
  if (harvestedLately(builder.context)) return;
  const open = items.filter(
    (item) =>
      !onAnOpenHarvestCard(builder.context, item) &&
      !stillWorthPickingIsAsked(builder.context, item),
  );
  const ready = open.filter(
    ({ crop, planting }) => stageWanting(crop, planting, 'harvest') !== null,
  );
  const [wholePlant] = ready.filter(({ crop }) => harvestTakesTheWholePlant(crop));
  if (wholePlant !== undefined) pushHarvestOf(builder, wholePlant);
  const picked = ready.filter(({ crop }) => !harvestTakesTheWholePlant(crop));
  if (picked.length === 0) return;
  const soon = open.filter(
    (item) => !ready.includes(item) && readyWithinTheLookahead(builder.context, item),
  );
  pushPicking(builder, [...picked, ...soon]);
}

function pushPicking(builder: Builder, round: readonly ResolvedPlanting[]): void {
  const [one] = round;
  if (one === undefined) return;
  if (round.length === 1) pushHarvestOf(builder, one);
  else pushHarvestRound(builder, round);
}
