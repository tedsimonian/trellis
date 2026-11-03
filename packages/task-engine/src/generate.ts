import { type CropHeat, type CropRecord, type GreenhouseTarget } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  DAYS_PER_WEEK,
  differenceInDays,
  type ForecastDay,
  formatIsoDate,
  type GreenhouseProfile,
  HEAT_RUN_LOOKAHEAD_DAYS,
  isResting,
  keepsAnOutdoorSeason,
  lastUsableDate,
  parseIsoDate,
  type PinchStyle,
  type Planting,
  type SlotValue,
  standsInTheOutdoorForecast,
  type Task,
  type TaskCandidate,
  type Urgency,
} from '@trellis/domain';
import { ruleAcquire } from './rules/acquire.js';
import { heldForGoodIn, ruleTooLateNotice } from './rules/end-of-life.js';
import { isUnderCover } from './stage.js';

import { type ConfirmationRequest, confirmationsDue } from './confirm.js';
import {
  type GenerationContext,
  passDay,
  type ResolvedPlanting,
  resolvePlantings,
} from './context.js';
import { namePhrase } from './crop-copy.js';
import { plantOutDate } from './dates.js';
import { askIfFinished, type FinishedTriggers } from './finished.js';
import {
  brightness,
  callsForVenting,
  firstToSuffer,
  greenhouseProfileOf,
  hasReadableThermometer,
  isUnheated,
  lastDayOfTheVentingSpell,
  type VentCeiling,
  ventingIsManual,
} from './greenhouse.js';
import { firstHeatRun, type HeatRun } from './heat-run.js';
import { type ObservationRequest, observationsDue } from './observe.js';
import {
  type Builder,
  containerLabel,
  daysAhead,
  groupedBy,
  growsInAPlanter,
  heldAsTooLate,
  type HeldCandidate,
  type HoldWords,
  hold,
  push,
  spacingSlots,
  stageFor,
  stageWanting,
  stated,
  todaysForecast,
  weatherRowKey,
} from './rules/builder.js';
import { plantingsHardeningOff, ruleHardenOff } from './rules/harden-off.js';
import { frostUrgencyForBand, ruleFrostProtect } from './rules/frost-protect.js';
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
import { shadeStandingUntil } from './shade.js';
import { wasRaisedUnderCover } from './stage.js';
import { containerKey, cropInContainerKey } from './subject.js';
import { familyOf, HEAT_TEMPLATE_BY_RESPONSE, heatReliefSteps } from './templates.js';
import { plantingIdsWateredBy } from './watering.js';
import { windowFor, windowWithinBand } from './window-band.js';

export { frostUrgencyForBand, plantingsHardeningOff };
export type { HeldCandidate };

const HEAT_INTERRUPT_LEAD_DAYS = 1;

const HEAT_URGENCY_IMMINENT: Urgency = 5;

const HEAT_URGENCY_APPROACHING: Urgency = 4;

const OBSERVATION_URGENCY: Urgency = 3;

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

function greenhouseTargetFor(crop: CropRecord, stageKey: string): GreenhouseTarget | undefined {
  return crop.greenhouse.targets.find((target) => target.stage_key === stageKey);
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

function standsInTheForecast(context: GenerationContext, item: ResolvedPlanting): boolean {
  // A closed greenhouse runs hotter by day than the air outside it by an amount nothing here knows.
  const { crop, planting } = item;
  return (
    planting.status === 'active' &&
    standsInTheOutdoorForecast(context.space.exposure) &&
    !isUnderCover(crop, planting)
  );
}

function heatAtRisk(context: GenerationContext, item: ResolvedPlanting): CropHeat | null {
  if (!standsInTheForecast(context, item)) return null;
  const { heat } = item.crop;
  if (heat === null) return null;
  return heat.stages_at_risk.includes(item.planting.current_stage_key) ? heat : null;
}

interface HeatSpeaker {
  readonly item: ResolvedPlanting;
  readonly heat: CropHeat;
  readonly run: HeatRun;
}

function heatSpeakerOf(
  context: GenerationContext,
  crop: readonly ResolvedPlanting[],
): HeatSpeaker | null {
  for (const item of crop) {
    const heat = heatAtRisk(context, item);
    if (heat === null) continue;
    const run = firstHeatRun(context.forecast.days, heat);
    return run === null ? null : { item, heat, run };
  }
  return null;
}

function heatSpeakersIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): readonly HeatSpeaker[] {
  return groupedBy(group, cropInContainerKey)
    .map((crop) => heatSpeakerOf(context, crop))
    .filter((speaker) => speaker !== null);
}

function ruleHeatProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const group of groupedBy(items, containerKey)) {
    const speakers = heatSpeakersIn(builder.context, group);
    const [first, ...rest] = speakers;
    if (first === undefined) continue;
    const spell = rest.reduce(
      (earliest, one) => (one.run.startsOn < earliest.run.startsOn ? one : earliest),
      first,
    );
    const covered = speakers.filter(
      (one) => one.run.startsOn >= spell.run.startsOn && one.run.startsOn <= spell.run.endsOn,
    );
    heatSpellOver(builder, { spell, covered, group });
  }
}

function shadeAlreadyUp(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): HoldWords | null {
  const until = shadeStandingUntil(group.map((item) => item.planting));
  if (until === null) return null;
  if (until < context.today) return null;
  return {
    reason: `the shade over these plants is already up until ${until}`,
    said: 'the shade over these plants is already up',
  };
}

interface HeatSpell {
  readonly spell: HeatSpeaker;
  readonly covered: readonly HeatSpeaker[];
  readonly group: readonly ResolvedPlanting[];
}

function heatSpellOver(builder: Builder, heat: HeatSpell): void {
  const { spell, group } = heat;
  const standing = shadeAlreadyUp(builder.context, group);
  if (standing !== null) {
    hold(builder, 'heat.protect', spell.item, standing.reason, { said: standing.said });
    return;
  }
  offerHeatProtect(builder, heat);
}

function offerHeatProtect(builder: Builder, heat: HeatSpell): void {
  const { context } = builder;
  const { spell } = heat;
  const { run } = spell;
  const daysAway = daysAhead(context, run.startsOn);
  if (daysAway > HEAT_RUN_LOOKAHEAD_DAYS) {
    hold(
      builder,
      'heat.protect',
      spell.item,
      `a run of ${String(run.days)} days at or above ${stated(context, spell.heat.day_max_temp_c.min, 'C')} starts on ${run.startsOn}, which is ${String(daysAway)} days out and beyond the ${String(HEAT_RUN_LOOKAHEAD_DAYS)} day lookahead`,
      {
        said: 'the hot spell is too far off to put shade up yet',
      },
    );
    return;
  }
  pushHeatProtect(builder, heat);
}

function shadeDays(context: GenerationContext, run: HeatRun): number {
  return Math.max(1, daysAhead(context, run.lastHotDay) + 1);
}

const MIXED_HEAT_TEMPLATE = 'heat.protect.mixed';

function heatSlotValues(context: GenerationContext, heat: HeatSpell): Record<string, SlotValue> {
  const { spell, covered } = heat;
  const { run } = spell;
  const names = new Set(covered.map(({ item }) => item.crop.common_name.toLowerCase()));
  const relief = new Set(covered.flatMap(({ heat: one }) => one.relief));
  return {
    ...(names.size === 1
      ? { plant_name: [...names].join('') }
      : { plant_names: namePhrase([...names]) }),
    container_label: containerLabel(context, spell.item.planting.container_id),
    run_days: run.days,
    peak_temperature: run.peakTemperatureC,
    onset_temperature: spell.heat.day_max_temp_c.min,
    relief_steps: heatReliefSteps([...relief]),
  };
}

function heatTemplateFor(heat: HeatSpell): string {
  const responses = new Set(heat.covered.map(({ heat: one }) => one.response));
  if (heat.covered.length === 1 && responses.size === 1) {
    return HEAT_TEMPLATE_BY_RESPONSE[heat.spell.heat.response];
  }
  return MIXED_HEAT_TEMPLATE;
}

function pushHeatProtect(builder: Builder, heat: HeatSpell): void {
  const { context } = builder;
  const { spell } = heat;
  const { run } = spell;
  const { crop, planting } = spell.item;
  const daysAway = daysAhead(context, run.startsOn);
  const bounds = windowFor('heat.protect', passDay(context), shadeDays(context, run));

  push(builder, {
    planting_id: planting.id,
    family: 'heat.protect',
    rule_id: 'heat.protect.run',
    template_id: heatTemplateFor(heat),
    slot_values: heatSlotValues(context, heat),
    urgency:
      daysAway <= HEAT_INTERRUPT_LEAD_DAYS ? HEAT_URGENCY_IMMINENT : HEAT_URGENCY_APPROACHING,
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['heat.day_max_temp_c', 'heat.response', 'heat.relief'],
      crop_version: crop.version,
      weather_rows: runDays(context, run).map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: `the forecast still holds ${String(run.days)} days at or above ${stated(context, spell.heat.day_max_temp_c.min, 'C')} from ${run.startsOn}`,
    },
  });
}

function runDays(context: GenerationContext, run: HeatRun): readonly string[] {
  return context.forecast.days.spanning(run.startsOn, run.endsOn).datesHeld;
}

function activeGreenhouseOf(
  context: GenerationContext,
  planting: ResolvedPlanting['planting'],
): GreenhouseProfile | null {
  return planting.status === 'active' ? greenhouseProfileOf(context.space) : null;
}

function conditionTargetFor(
  builder: Builder,
  item: ResolvedPlanting,
): GreenhouseTarget | undefined {
  const { crop, planting } = item;
  const profile = activeGreenhouseOf(builder.context, planting);
  if (profile === null) return undefined;
  if (!hasReadableThermometer(profile)) {
    hold(
      builder,
      'greenhouse.condition',
      item,
      'the greenhouse has no thermometer, so a temperature to hold it to is one the gardener cannot check',
    );
    return undefined;
  }
  const target = greenhouseTargetFor(crop, planting.current_stage_key);
  if (target === undefined) {
    hold(
      builder,
      'greenhouse.condition',
      item,
      `no curated greenhouse target for the ${planting.current_stage_key} stage, so the engine has no number to state`,
    );
  }
  return target;
}

const UNTIMED_STAGE_DAYS = 14;

function stageDaysOf(crop: CropRecord, stageKey: string): number {
  return stageFor(crop, stageKey)?.typical_duration_days?.max ?? UNTIMED_STAGE_DAYS;
}

function doneAndStillStanding(
  context: GenerationContext,
  plantingId: string,
  templateId: string,
  slotValues: Readonly<Record<string, SlotValue>>,
): boolean {
  return (context.completedInWindow ?? []).some(
    (task) =>
      task.planting_id === plantingId &&
      task.template_id === templateId &&
      lastUsableDate(task) >= context.today &&
      Object.entries(slotValues).every(([key, value]) => task.slot_values[key] === value),
  );
}

function ruleGreenhouseCondition(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const target = conditionTargetFor(builder, item);
  if (target === undefined) return;
  const unheated = isUnheated(context.space);
  const templateId = unheated
    ? 'greenhouse.condition.vent_above'
    : 'greenhouse.condition.hold_band';
  const slotValues: Record<string, SlotValue> = unheated
    ? { day_temp_max: target.air_temp_day_c.max }
    : {
        plant_name: crop.common_name.toLowerCase(),
        day_temp_min: target.air_temp_day_c.min,
        day_temp_max: target.air_temp_day_c.max,
        night_temp_min: target.air_temp_night_c.min,
        night_temp_max: target.air_temp_night_c.max,
        damage_temp_min: target.damage_temp_min_c,
      };
  if (doneAndStillStanding(context, planting.id, templateId, slotValues)) return;
  const stageDays = stageDaysOf(crop, planting.current_stage_key);
  const bounds = windowFor('greenhouse.condition', passDay(context), stageDays);

  push(builder, {
    planting_id: planting.id,
    family: 'greenhouse.condition',
    rule_id: 'greenhouse.condition.hold_band',
    template_id: templateId,
    slot_values: slotValues,
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${planting.current_stage_key}`],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the planting is still at the ${planting.current_stage_key} stage`,
    },
  });
}

function ventCeilings(items: readonly ResolvedPlanting[]): VentCeiling[] {
  const ceilings: VentCeiling[] = [];
  for (const { crop, planting } of items) {
    if (planting.status !== 'active') continue;
    const target = greenhouseTargetFor(crop, planting.current_stage_key);
    if (target !== undefined) ceilings.push({ crop, target });
  }
  return ceilings;
}

function ventHold(context: GenerationContext, day: ForecastDay, ceiling: number): string | null {
  const sun = brightness(day);
  if (sun === 'unknown')
    return `the forecast for ${day.date} does not say how much sun it will carry`;
  if (sun === 'dull')
    return `${day.date} is not forecast to carry enough sun to heat a closed house`;
  if (!callsForVenting(day, ceiling)) {
    return `the outdoor high on ${day.date} is ${stated(context, day.temperature_max_c, 'C')}, which is not a hot enough day to carry a closed house up to the ${stated(context, ceiling, 'C')} this crop is held under`;
  }
  return null;
}

function openVentCards(context: GenerationContext, day: ForecastDay): readonly Task[] {
  return context.openTasks.filter(
    (task) => familyOf(task.template_id) === 'greenhouse.vent' && lastUsableDate(task) >= day.date,
  );
}

function anOpenVentSpellCarriesOn(
  context: GenerationContext,
  day: ForecastDay,
  ceiling: number,
): boolean {
  return openVentCards(context, day).some((task) => {
    if (brightness(day) === 'unknown') return true;
    return [...context.forecast.days.narrowedTo(day.date, lastUsableDate(task)).inDateOrder()].some(
      (one) => callsForVenting(one, ceiling),
    );
  });
}

function ventSpeaker(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  day: ForecastDay,
  lowest: VentCeiling,
): ResolvedPlanting | undefined {
  const open = new Set(openVentCards(context, day).map((task) => task.planting_id));
  return (
    items.find((entry) => entry.planting.status === 'active' && open.has(entry.planting.id)) ??
    items.find((entry) => entry.crop.slug === lowest.crop.slug) ??
    items[0]
  );
}

function ruleGreenhouseVent(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const profile = greenhouseProfileOf(context.space);
  if (profile === null || !ventingIsManual(profile)) return;
  const today = todaysForecast(context);
  if (today === undefined) return;

  const lowest = firstToSuffer(ventCeilings(items));
  if (lowest === null) return;
  pushOrHoldVent(builder, items, profile, { day: today, lowest });
}

interface VentDecision {
  readonly day: ForecastDay;
  readonly lowest: VentCeiling;
}

function ventTemplateFor(profile: GreenhouseProfile, spellDays: number): string {
  const span = spellDays > 1 ? 'greenhouse.vent.hot_spell' : 'greenhouse.vent.hot_day';
  return hasReadableThermometer(profile) ? span : `${span}_unread`;
}

function pushOrHoldVent(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  profile: GreenhouseProfile,
  decision: VentDecision,
): void {
  const { context } = builder;
  const { day, lowest } = decision;
  const ceiling = lowest.target.ventilation_trigger_temp_c;
  const speaker = ventSpeaker(context, items, day, lowest);
  if (speaker === undefined) return;

  const reason = ventHold(context, day, ceiling);
  if (reason !== null && !anOpenVentSpellCarriesOn(context, day, ceiling)) {
    hold(builder, 'greenhouse.vent', speaker, reason);
    return;
  }

  const last = lastDayOfTheVentingSpell(context.forecast.days, day, ceiling);
  const spell = context.forecast.days.spanning(day.date, last.date).datesHeld;
  const hottest = Math.max(
    ...[...context.forecast.days.narrowedTo(day.date, last.date).inDateOrder()].map(
      (one) => one.temperature_max_c,
    ),
  );
  const bounds = windowWithinBand(
    'greenhouse.vent',
    passDay(context),
    spell.length,
    parseIsoDate(last.date),
  );
  push(builder, {
    planting_id: speaker.planting.id,
    family: 'greenhouse.vent',
    rule_id: 'greenhouse.vent.hot_spell',
    template_id: ventTemplateFor(profile, spell.length),
    slot_values: {
      plant_name: lowest.crop.common_name.toLowerCase(),
      outdoor_max: hottest,
      crop_ceiling: ceiling,
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${lowest.target.stage_key}`],
      crop_version: lowest.crop.version,
      weather_rows: spell.map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: `the hot spell from ${day.date} to ${last.date} stays bright, with outdoor highs that carry a closed house past ${stated(context, ceiling, 'C')}`,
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
