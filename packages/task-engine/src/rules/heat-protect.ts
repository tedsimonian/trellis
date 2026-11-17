import { type CropHeat } from '@trellis/crop-schema/pure';
import {
  parseIsoDate,
  type SlotValue,
  standsInTheOutdoorForecast,
  type Urgency,
  weekdayName,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { namePhrase } from '../crop-copy.js';
import { firstHeatRun, type HeatRun, HEAT_RUN_LOOKAHEAD_DAYS } from '../heat-run.js';
import { shadeStandingUntil } from '../shade.js';
import { isUnderCover } from '../stage.js';
import { containerKey, cropInContainerKey } from '../subject.js';
import { HEAT_TEMPLATE_BY_RESPONSE, heatReliefSteps, type TemplateId } from '../templates.js';
import { windowFor } from '../family-window-limits.js';
import {
  type Builder,
  containerLabel,
  daysAhead,
  groupedBy,
  type HoldWords,
  hold,
  push,
  stated,
  weatherRowKey,
} from './builder.js';

const HEAT_INTERRUPT_LEAD_DAYS = 1;

const HEAT_URGENCY_IMMINENT: Urgency = 5;

const HEAT_URGENCY_APPROACHING: Urgency = 4;

/**
 * Reports whether an active planting stands in the heat the outdoor forecast gives. A plant under
 * cover does not: a closed greenhouse runs hotter by day than the air outside it, by an amount
 * nothing here knows.
 */
export function standsInTheForecast(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): boolean {
  const { crop, planting } = resolved;
  return (
    planting.status === 'active' &&
    standsInTheOutdoorForecast(context.space.exposure) &&
    !isUnderCover(crop, planting)
  );
}

function heatAtRisk(context: GenerationContext, resolved: ResolvedPlanting): CropHeat | null {
  if (!standsInTheForecast(context, resolved)) return null;
  const { heat } = resolved.crop;
  if (heat === null) return null;
  return heat.stages_at_risk.includes(resolved.planting.current_stage_key) ? heat : null;
}

interface HeatSpeaker {
  readonly resolved: ResolvedPlanting;
  readonly heat: CropHeat;
  readonly run: HeatRun;
}

function heatSpeakerOf(
  context: GenerationContext,
  sameCropInContainer: readonly ResolvedPlanting[],
): HeatSpeaker | null {
  for (const resolved of sameCropInContainer) {
    const heat = heatAtRisk(context, resolved);
    if (heat === null) continue;
    const run = firstHeatRun(context.forecast.days, heat);
    return run === null ? null : { resolved, heat, run };
  }
  return null;
}

function heatSpeakersIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): readonly HeatSpeaker[] {
  return groupedBy(group, cropInContainerKey)
    .map((sameCropInContainer) => heatSpeakerOf(context, sameCropInContainer))
    .filter((speaker) => speaker !== null);
}

export function ruleHeatProtect(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  for (const group of groupedBy(resolvedPlantings, containerKey)) {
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
  const until = shadeStandingUntil(group.map((resolved) => resolved.planting));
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
    hold(builder, 'heat.protect', spell.resolved, standing.reason, { said: standing.said });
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
      spell.resolved,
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
  const names = new Set(covered.map(({ resolved }) => resolved.crop.common_name.toLowerCase()));
  const relief = new Set(covered.flatMap(({ heat: one }) => one.relief));
  return {
    ...(names.size === 1
      ? { plant_name: [...names].join('') }
      : { plant_names: namePhrase([...names]) }),
    container_label: containerLabel(context, spell.resolved.planting.container_id),
    heat_from: weekdayName(parseIsoDate(run.startsOn)),
    heat_starts_on: run.startsOn,
    run_days: run.days,
    peak_temperature: run.peakTemperatureC,
    onset_temperature: spell.heat.day_max_temp_c.min,
    relief_steps: heatReliefSteps([...relief]),
  };
}

function heatTemplateFor(heat: HeatSpell): TemplateId {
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
  const { crop, planting } = spell.resolved;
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
