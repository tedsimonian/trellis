import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type SlotValue,
  type Task,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { askIfFinished, type FinishedTriggers } from '../finished.js';
import { firstHeatRun } from '../heat-run.js';
import { familyOf, templateIdOf, type TemplateId } from '../templates.js';
import { plantingIdsWateredBy } from '../watering.js';
import { windowFor } from '../window-band.js';
import { type Builder, hold, push } from './builder.js';
import { standsInTheForecast } from './heat-protect.js';
import { onAnOpenHarvestCard } from './harvest.js';

const FINISHED_QUESTION_DAYS = 7;

const FINISHED_TEMPLATE = {
  both: 'end_of_life.is_it_finished',
  nothing_to_pick: 'end_of_life.is_it_finished.nothing_to_pick',
  picking_time_over: 'end_of_life.is_it_finished.picking_time_over',
  long_picking: 'end_of_life.is_it_finished.long_picking',
  after_heat: 'end_of_life.is_it_finished.after_heat',
} as const;

function emptyHandedTemplateFor(triggers: FinishedTriggers): TemplateId {
  return triggers.pickingRanOutOn === null
    ? FINISHED_TEMPLATE.nothing_to_pick
    : FINISHED_TEMPLATE.both;
}

function finishedTemplateFor(triggers: FinishedTriggers): TemplateId {
  if (triggers.emptyHanded !== null) return emptyHandedTemplateFor(triggers);
  if (triggers.pickingRanOutOn !== null) return FINISHED_TEMPLATE.picking_time_over;
  return triggers.pickingDays === null
    ? FINISHED_TEMPLATE.after_heat
    : FINISHED_TEMPLATE.long_picking;
}

const ASKS_IF_STILL_WORTH_PICKING: ReadonlySet<string> = new Set([
  FINISHED_TEMPLATE.long_picking,
  FINISHED_TEMPLATE.after_heat,
]);

function finishedSlotValues(
  crop: CropRecord,
  triggers: FinishedTriggers,
): Record<string, SlotValue> {
  const slots: Record<string, SlotValue> = { plant_name: crop.common_name.toLowerCase() };
  if (triggers.emptyHanded !== null) slots['empty_handed_count'] = triggers.emptyHanded;
  if (triggers.pickingRanOutOn !== null) {
    slots['picking_ran_out_on'] = triggers.pickingRanOutOn;
  }
  if (triggers.pickingDays !== null) slots['picking_days'] = triggers.pickingDays;
  return slots;
}

function isHeatCardIn(context: GenerationContext, task: Task, containerId: string): boolean {
  if (familyOf(templateIdOf(task)) !== 'heat.protect') return false;
  const spoken = context.space.plantings.find((one) => one.id === task.planting_id);
  return spoken?.container_id === containerId;
}

function heatCardEndedOn(context: GenerationContext, containerId: string): CalendarDay | null {
  const ended = context.recentlyReleased
    .filter((task) => isHeatCardIn(context, task, containerId))
    .map((task) => formatIsoDate(task.window_end))
    .filter((day) => day <= context.today);
  return ended.length === 0 ? null : ended.reduce((a, b) => (b > a ? b : a));
}

function aHeatRunIsUnderway(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { heat } = item.crop;
  if (heat === null) return false;
  const run = firstHeatRun(context.forecast.days, heat);
  return run !== null && run.startsOn <= context.today;
}

function endedWithinTheQuestionWindow(
  context: GenerationContext,
  ended: CalendarDay | null,
): CalendarDay | null {
  if (ended === null) return null;
  const sinceEnded = differenceInDays(parseIsoDate(ended), parseIsoDate(context.today));
  return sinceEnded < FINISHED_QUESTION_DAYS ? ended : null;
}

function heatRunOverOn(context: GenerationContext, item: ResolvedPlanting): CalendarDay | null {
  if (item.crop.heat === null || !standsInTheForecast(context, item)) return null;
  if (aHeatRunIsUnderway(context, item)) return null;
  return endedWithinTheQuestionWindow(
    context,
    heatCardEndedOn(context, item.planting.container_id),
  );
}

function finishedCropFields(triggers: FinishedTriggers): string[] {
  const fields: string[] = [];
  if (triggers.pickingRanOutOn !== null) fields.push('harvest.harvest_window_days');
  if (triggers.heatRunOverOn !== null) fields.push('heat.response');
  return fields;
}

function aHarvestIsOpenFor(builder: Builder, item: ResolvedPlanting): boolean {
  return (
    onAnOpenHarvestCard(builder.context, item) ||
    builder.candidates.some(
      (candidate) =>
        candidate.family === 'harvest' &&
        plantingIdsWateredBy(candidate).includes(item.planting.id),
    )
  );
}

export function ruleAskIfFinished(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const triggers = askIfFinished(crop, planting, {
    on: context.today,
    heatRunOverOn: heatRunOverOn(context, item),
  });
  if (triggers === null) return;
  const template_id = finishedTemplateFor(triggers);
  if (ASKS_IF_STILL_WORTH_PICKING.has(template_id) && aHarvestIsOpenFor(builder, item)) {
    hold(builder, 'end_of_life', item, 'a harvest card for this plant is still open');
    return;
  }
  const bounds = windowFor('end_of_life', passDay(context), FINISHED_QUESTION_DAYS);
  push(builder, {
    planting_id: planting.id,
    family: 'end_of_life',
    rule_id: 'end_of_life.is_it_finished',
    template_id,
    slot_values: finishedSlotValues(crop, triggers),
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: finishedCropFields(triggers),
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still standing where there is something to pick',
    },
  });
}
