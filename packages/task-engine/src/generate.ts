import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  DAYS_PER_WEEK,
  differenceInDays,
  formatIsoDate,
  isResting,
  keepsAnOutdoorSeason,
  lastUsableDate,
  parseIsoDate,
  type PinchStyle,
  type Planting,
  type SlotValue,
  type TaskCandidate,
  type Urgency,
} from '@trellis/domain';
import { ruleAcquire } from './rules/acquire.js';
import { ruleGreenhouseCondition } from './rules/greenhouse-condition.js';
import { ruleGreenhouseVent } from './rules/greenhouse-vent.js';
import { heldForGoodIn, ruleTooLateNotice } from './rules/end-of-life.js';

import { type ConfirmationRequest, confirmationsDue } from './confirm.js';
import {
  type GenerationContext,
  passDay,
  type ResolvedPlanting,
  resolvePlantings,
} from './context.js';
import { plantOutDate } from './dates.js';
import { askIfFinished, type FinishedTriggers } from './finished.js';
import { firstHeatRun } from './heat-run.js';
import { type ObservationRequest, observationsDue } from './observe.js';
import {
  type Builder,
  containerLabel,
  growsInAPlanter,
  heldAsTooLate,
  type HeldCandidate,
  hold,
  push,
  spacingSlots,
  stageWanting,
} from './rules/builder.js';
import { plantingsHardeningOff, ruleHardenOff } from './rules/harden-off.js';
import { frostUrgencyForBand, ruleFrostProtect } from './rules/frost-protect.js';
import { ruleHeatProtect, standsInTheForecast } from './rules/heat-protect.js';
import { onAnOpenHarvestCard, ruleHarvest } from './rules/harvest.js';
import { TRANSPLANT_RULE } from './rules/transplant.js';
import { ruleSowDirect } from './rules/sow-direct.js';
import { ruleSowIndoor } from './rules/sow-indoor.js';
import { ruleSowSuccession } from './rules/sow-succession.js';
import {
  ruleWaterGreenhouse,
  ruleWaterIndoor,
  ruleWaterOutdoor,
  ruleWaterRounds,
} from './rules/water.js';
import { wasRaisedUnderCover } from './stage.js';
import { familyOf } from './templates.js';
import { plantingIdsWateredBy } from './watering.js';
import { windowFor } from './window-band.js';

export { frostUrgencyForBand, plantingsHardeningOff };
export type { HeldCandidate };

const OBSERVATION_URGENCY: Urgency = 3;

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

function ruleThin(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'thin') === null) return;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;

  const bounds = windowFor('thin', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'thin',
    rule_id: 'thin.seedlings',
    template_id: growsInAPlanter(context, planting) ? 'thin.seedlings_planter' : 'thin.seedlings',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, item, spacing),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['sowing.spacing_in_row_cm'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the seedlings are still crowded',
    },
  });
}

const POT_ON_MINIMUM_LEAD_DAYS = 14;

function potOnHold(context: GenerationContext, item: ResolvedPlanting): string | null {
  if (!keepsAnOutdoorSeason(context.space)) {
    return 'the plants move straight into their own container, so a bigger pot would only be moved again';
  }
  const plantOut = plantOutDate(context, item);
  if (plantOut === null) return null;
  if (differenceInDays(passDay(context), plantOut) >= POT_ON_MINIMUM_LEAD_DAYS) return null;
  return `planting out falls on ${formatIsoDate(plantOut)}, less than ${String(POT_ON_MINIMUM_LEAD_DAYS)} days away, so a bigger pot would only be moved again`;
}

function rulePotOn(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  // No extension source publishes a lead time from germination to potting on, so the stage decides.
  if (stageWanting(crop, planting, 'pot_on') === null) return;
  if (!wasRaisedUnderCover(crop, planting)) return;

  const soon = potOnHold(context, item);
  if (soon !== null) {
    hold(builder, 'pot_on', item, soon);
    return;
  }

  const bounds = windowFor('pot_on', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pot_on',
    rule_id: 'pot_on.into_a_bigger_pot',
    template_id: 'pot_on.into_a_bigger_pot',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      plant_count: planting.quantity,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.actions'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the roots have filled the container the plant was raised in',
    },
  });
}

function supportJobFor(crop: CropRecord, planting: Planting): 'support.stake' | 'support.tie' {
  if (crop.suitability.support_required !== 'stake') return 'support.stake';
  const firstStage = crop.stages.findIndex((stage) => stage.actions.includes('support'));
  const current = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  return firstStage >= 0 && current > firstStage ? 'support.tie' : 'support.stake';
}

function ruleSupport(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'support') === null) return;
  if (crop.suitability.support_required === 'none') return;

  const bounds = windowFor('support', passDay(context), DAYS_PER_WEEK);
  const job = supportJobFor(crop, planting);
  push(builder, {
    planting_id: planting.id,
    family: 'support',
    rule_id: job,
    template_id: job,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      support_kind: crop.suitability.support_required,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['suitability.support_required'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition:
        'the plant is tall enough to need holding up and short enough to tie in without damage',
    },
  });
}

const PINCH_TEMPLATE_BY_STYLE: Readonly<Record<PinchStyle, string>> = {
  side_shoot: 'prune.pinch.side_shoots',
  growing_tip: 'prune.pinch.growing_tip',
};

function rulePinch(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pinch') === null) return;
  if (crop.training === null) return;

  const bounds = windowFor('prune.pinch', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'prune.pinch',
    rule_id: `prune.pinch.${crop.training.pinch_style}`,
    template_id: PINCH_TEMPLATE_BY_STYLE[crop.training.pinch_style],
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['training.pinch_style'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still growing and has not been cut back this week',
    },
  });
}

function rulePollinate(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pollinate') === null) return;
  const sexes = new Set(crop.flower_sexes);
  if (!sexes.has('male') || !sexes.has('female')) return;

  const bounds = windowFor('pollinate', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pollinate',
    rule_id: 'pollinate.separate_flowers',
    template_id: 'pollinate.by_insects',
    slot_values: { plant_name: crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['flower_sexes'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is in flower and no fruit has set yet',
    },
  });
}

const FINISHED_QUESTION_DAYS = 7;

const FINISHED_TEMPLATE = {
  both: 'end_of_life.is_it_finished',
  nothing_to_pick: 'end_of_life.is_it_finished.nothing_to_pick',
  picking_time_over: 'end_of_life.is_it_finished.picking_time_over',
  long_picking: 'end_of_life.is_it_finished.long_picking',
  after_heat: 'end_of_life.is_it_finished.after_heat',
} as const;

function finishedTemplateFor(triggers: FinishedTriggers): string {
  if (triggers.emptyHanded !== null) {
    return triggers.pickingRanOutOn === null
      ? FINISHED_TEMPLATE.nothing_to_pick
      : FINISHED_TEMPLATE.both;
  }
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

function heatCardEndedOn(context: GenerationContext, containerId: string): CalendarDay | null {
  let latest: CalendarDay | null = null;
  for (const task of context.recentlyReleased) {
    if (familyOf(task.template_id) !== 'heat.protect') continue;
    const spoken = context.space.plantings.find((one) => one.id === task.planting_id);
    if (spoken?.container_id !== containerId) continue;
    const ended = formatIsoDate(task.window_end);
    if (ended <= context.today && (latest === null || ended > latest)) latest = ended;
  }
  return latest;
}

function heatRunOverOn(context: GenerationContext, item: ResolvedPlanting): CalendarDay | null {
  const { heat } = item.crop;
  if (heat === null || !standsInTheForecast(context, item)) return null;
  const run = firstHeatRun(context.forecast.days, heat);
  if (run !== null && run.startsOn <= context.today) return null;
  const ended = heatCardEndedOn(context, item.planting.container_id);
  if (ended === null) return null;
  const sinceEnded = differenceInDays(parseIsoDate(ended), parseIsoDate(context.today));
  return sinceEnded < FINISHED_QUESTION_DAYS ? ended : null;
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

function ruleAskIfFinished(builder: Builder, item: ResolvedPlanting): void {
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

const CONTAINER_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] =
  [ruleFrostProtect, ruleHeatProtect];

function reportHardeningTooLate(builder: Builder, item: ResolvedPlanting): void {
  heldAsTooLate(builder, 'harden_off', item);
}

const RULES_THAT_OUTLIVE_THE_SEASON: readonly ((
  builder: Builder,
  item: ResolvedPlanting,
) => void)[] = [ruleSowDirect, ruleSowIndoor, TRANSPLANT_RULE, reportHardeningTooLate];

const RULES: readonly ((builder: Builder, item: ResolvedPlanting) => void)[] = [
  ruleSowDirect,
  ruleSowIndoor,
  TRANSPLANT_RULE,
  ruleGreenhouseCondition,
  ruleWaterOutdoor,
  ruleWaterIndoor,
  ruleWaterGreenhouse,
  ruleThin,
  rulePotOn,
  ruleSupport,
  rulePinch,
  rulePollinate,
  ruleSowSuccession,
];

function ruleConfirm(builder: Builder, over: ReadonlyMap<string, Date>): void {
  const { context } = builder;
  for (const request of confirmationsDue(context)) {
    if (request.missed.planting_id !== null && over.has(request.missed.planting_id)) continue;
    pushConfirmation(builder, request);
  }
}

function pushConfirmation(builder: Builder, request: ConfirmationRequest): void {
  const { context } = builder;
  const { missed, job } = request;
  const planting = context.space.plantings.find((row) => row.id === missed.planting_id);
  const crop = planting === undefined ? undefined : context.crops.get(planting.crop_slug);
  if (planting === undefined || crop === undefined) return;

  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      subject_task_id: missed.id,
      family: 'observe.confirm',
      rule_id: 'observe.confirm.missed_job',
      template_id: 'observe.confirm.missed_job',
      slot_values: {
        job,
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        closed_on: lastUsableDate(missed),
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: missed.crop_version ?? 0,
        weather_rows: [],
        observations: [],
        precondition: `nothing has been said about the ${missed.template_id} job whose window closed on ${lastUsableDate(missed)}`,
      },
    },
    `:${missed.id}`,
  );
}

function ruleObserveStage(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const pass = observationsDue(builder.context, items);
  for (const skipped of pass.held) {
    builder.held.push({
      family: 'observe.confirm',
      crop_slug: skipped.planting.crop_slug,
      planting_id: skipped.planting.id,
      reason: skipped.reason,
      note: null,
      said: null,
      about_day: null,
    });
  }
  const first = pass.due[0];
  if (first !== undefined) pushObservation(builder, first);
}

function pushObservation(builder: Builder, request: ObservationRequest): void {
  const { context } = builder;
  const { planting, crop } = request;
  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      family: 'observe.confirm',
      urgency: OBSERVATION_URGENCY,
      rule_id: request.templateId,
      template_id: request.templateId,
      slot_values: {
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        observation: request.prompt,
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: crop.version,
        weather_rows: [],
        observations: [],
        precondition: `the ${crop.slug} is still standing on ${request.standingOnStage}`,
      },
    },
    '.stage',
  );
}

const SPACE_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] = [
  ruleWaterRounds,
  ruleHardenOff,
  ruleGreenhouseVent,
  ruleHarvest,
  ruleAcquire,
  ruleObserveStage,
];

function spaceRulesFor(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  going: readonly ResolvedPlanting[],
): void {
  for (const rule of SPACE_RULES) rule(builder, rule === ruleAcquire ? items : going);
}

function rulesFor(builder: Builder, item: ResolvedPlanting, heldFrom: Date | undefined): void {
  if (heldFrom !== undefined) ruleTooLateNotice(builder, item, heldFrom);
  const rules = heldFrom === undefined ? RULES : RULES_THAT_OUTLIVE_THE_SEASON;
  for (const rule of rules) rule(builder, item);
}

export function generateCandidates(context: GenerationContext): GenerationResult {
  if (isResting(context.space)) return { candidates: [], held: [] };
  const builder: Builder = {
    context,
    candidates: [],
    held: [],
    watering: [],
    waterSlot: null,
  };
  const items = resolvePlantings(context);
  const over = heldForGoodIn(context, items);
  const going = items.filter((item) => !over.has(item.planting.id));
  for (const rule of CONTAINER_RULES) rule(builder, going);
  for (const item of items) rulesFor(builder, item, over.get(item.planting.id));
  spaceRulesFor(builder, items, going);
  for (const item of going) ruleAskIfFinished(builder, item);
  ruleConfirm(builder, over);
  return { candidates: builder.candidates, held: builder.held };
}
