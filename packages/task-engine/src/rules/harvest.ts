import { type CropRecord, type CropStage } from '@trellis/crop-schema/pure';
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
import { firstRipenessCue, shortNamePhrase, ripenessDetail } from '../crop-copy.js';
import { pickingPeriodIsStated } from '../finished.js';
import { harvestYearHasCome } from '../harvest-year.js';
import { harvestTakesTheWholePlant, standingOn, stageFor, stageWanting } from '../stage.js';
import {
  CUT_WHOLE_HARVEST_TEMPLATE,
  DEFAULT_HARVEST_TEMPLATE,
  HARVEST_BODY_NAMES_MAX_CHARS,
  HARVEST_ROUND_TEMPLATE,
  DIG_HARVEST_TEMPLATE,
  HARVEST_TEMPLATE_BY_CATEGORY,
  LIFT_WHOLE_HARVEST_TEMPLATE,
  WHOLE_PLANT_HARVEST_TEMPLATES,
  familyOf,
  type TemplateId,
  templateIdOf,
} from '../templates.js';
import { PLANTING_IDS_SLOT, plantingIdsWateredBy } from '../watering.js';
import { windowFor } from '../family-window-limits.js';
import { stillWorthPickingIsAsked } from './ask-if-finished.js';
import { containerLabel, push, type Builder } from './builder.js';

function harvestWindow(crop: CropRecord): { days: number; citable: boolean } {
  const citable = pickingPeriodIsStated(crop);
  const floorDays = WINDOW_BOUNDS_BY_FAMILY.harvest.minHours / HOURS_PER_DAY;
  return { days: citable ? crop.harvest.harvest_window_days.min : floorDays, citable };
}

function ripenessSlots(crop: CropRecord): Record<string, SlotValue> {
  return {
    ripeness_cue: firstRipenessCue(crop),
    ripeness_detail: ripenessDetail(crop),
  };
}

function onAnOpenHarvestCard(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(templateIdOf(task)) === 'harvest' &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(resolved.planting.id),
  );
}

const HARVEST_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Harvest the '.length;

function harvestNames(crops: readonly CropRecord[], maxChars: number): string {
  const names = crops.map((crop) => crop.common_name.toLowerCase());
  return shortNamePhrase(names, maxChars) ?? `${String(names.length)} crops`;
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
      plant_names: harvestNames(crops, HARVEST_NAMES_MAX_CHARS),
      plant_names_body: harvestNames(crops, HARVEST_BODY_NAMES_MAX_CHARS),
      [PLANTING_IDS_SLOT]: ready.map(({ planting }) => planting.id).join(','),
      ripeness_details: harvestDetails(crops),
    },
    weather_dependent: false,
    window: bounds,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(windows.every((w) => w.citable) ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: first.crop.version,
      weather_rows: [],
      precondition: 'the crops are at a usable size',
    },
  });
}

function wholePlantHarvestTemplate(crop: CropRecord): TemplateId {
  if (crop.harvest.harvest_method === 'single_cut') return CUT_WHOLE_HARVEST_TEMPLATE;
  if (crop.harvest.harvest_method === 'dig') return DIG_HARVEST_TEMPLATE;
  return LIFT_WHOLE_HARVEST_TEMPLATE;
}

function harvestTemplateOf(crop: CropRecord): TemplateId {
  if (harvestTakesTheWholePlant(crop)) return wholePlantHarvestTemplate(crop);
  return HARVEST_TEMPLATE_BY_CATEGORY[crop.crop_category] ?? DEFAULT_HARVEST_TEMPLATE;
}

function pushHarvestOf(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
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
    window: bounds,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(window.citable ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: crop.version,
      weather_rows: [],
      precondition: 'the crop is at a usable size',
    },
  });
}

const HARVEST_ROUND_DAYS = 3;

function isHarvestStage(stage: CropStage | undefined): boolean {
  return stage?.actions.includes('harvest') === true;
}

function ripensOn(
  crop: CropRecord,
  stage: CropStage | undefined,
  enteredOn: string,
): string | null {
  const shortest = stage?.typical_duration_days?.min;
  const next = crop.stages[crop.stages.findIndex((candidate) => candidate === stage) + 1];
  if (shortest === undefined || !isHarvestStage(next)) return null;
  return formatIsoDate(addDays(parseIsoDate(enteredOn), shortest));
}

function fallsAfterAndWithin(ripeOn: string | null, today: string, later: string): boolean {
  return ripeOn !== null && today < ripeOn && ripeOn <= later;
}

function harvestRoundApplies(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  if (resolved.planting.status !== 'active') return false;
  if (harvestTakesTheWholePlant(resolved.crop)) return false;
  return harvestYearHasCome(resolved.crop, resolved.planting, context.today);
}

function ripeWithinTheRound(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  if (!harvestRoundApplies(context, resolved)) return false;
  const later = formatIsoDate(addDays(parseIsoDate(context.today), HARVEST_ROUND_DAYS));
  const standing = standingOn(resolved.crop, resolved.planting, later);
  const stage = stageFor(resolved.crop, standing.stageKey);
  if (isHarvestStage(stage)) return true;
  return fallsAfterAndWithin(
    ripensOn(resolved.crop, stage, standing.enteredOn),
    context.today,
    later,
  );
}

/**
 * Reports whether a harvest round in the space started in the last `HARVEST_ROUND_DAYS`, ticked or
 * not. A gardener picks a bed in one go, so a space gets at most one round in that many days.
 */
function harvestedLately(context: GenerationContext): boolean {
  const since = formatIsoDate(addDays(parseIsoDate(context.today), -HARVEST_ROUND_DAYS));
  return (context.cardsThisWeek ?? []).some(
    (task) =>
      familyOf(templateIdOf(task)) === 'harvest' &&
      !WHOLE_PLANT_HARVEST_TEMPLATES.has(templateIdOf(task)) &&
      formatIsoDate(task.window_start) > since,
  );
}

export function ruleHarvest(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  if (harvestedLately(builder.context)) return;
  const open = resolvedPlantings.filter(
    (resolved) =>
      !onAnOpenHarvestCard(builder.context, resolved) &&
      !stillWorthPickingIsAsked(builder.context, resolved),
  );
  const ready = open.filter(
    ({ crop, planting }) =>
      stageWanting(crop, planting, 'harvest') !== null &&
      harvestYearHasCome(crop, planting, builder.context.today),
  );
  const [wholePlant] = ready.filter(({ crop }) => harvestTakesTheWholePlant(crop));
  if (wholePlant !== undefined) pushHarvestOf(builder, wholePlant);
  const picked = ready.filter(({ crop }) => !harvestTakesTheWholePlant(crop));
  if (picked.length === 0) return;
  const soon = open.filter(
    (resolved) => !ready.includes(resolved) && ripeWithinTheRound(builder.context, resolved),
  );
  pushPicking(builder, [...picked, ...soon]);
}

function pushPicking(builder: Builder, round: readonly ResolvedPlanting[]): void {
  const [resolved] = round;
  if (resolved === undefined) return;
  if (round.length === 1) pushHarvestOf(builder, resolved);
  else pushHarvestRound(builder, round);
}
