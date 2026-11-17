import {
  type ForecastDay,
  type GreenhouseProfile,
  lastUsableDate,
  parseIsoDate,
  type Task,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import {
  brightness,
  callsForVenting,
  firstToSuffer,
  greenhouseProfileOf,
  greenhouseTargetFor,
  hasReadableThermometer,
  lastDayOfTheVentingSpell,
  type VentCeiling,
  ventingIsManual,
} from '../greenhouse.js';
import { familyOf, templateIdOf, type TemplateId } from '../templates.js';
import { windowWithinFamilyLimits } from '../family-window-limits.js';
import { type Builder, hold, push, stated, todaysForecast, weatherRowKey } from './builder.js';

interface VentDecision {
  readonly day: ForecastDay;
  readonly lowest: VentCeiling;
}

function ventCeilings(resolvedPlantings: readonly ResolvedPlanting[]): VentCeiling[] {
  const ceilings: VentCeiling[] = [];
  for (const { crop, planting } of resolvedPlantings) {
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
    (task) =>
      familyOf(templateIdOf(task)) === 'greenhouse.vent' && lastUsableDate(task) >= day.date,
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
  resolvedPlantings: readonly ResolvedPlanting[],
  day: ForecastDay,
  lowest: VentCeiling,
): ResolvedPlanting | undefined {
  const open = new Set(openVentCards(context, day).map((task) => task.planting_id));
  return (
    resolvedPlantings.find(
      (resolved) => resolved.planting.status === 'active' && open.has(resolved.planting.id),
    ) ??
    resolvedPlantings.find((resolved) => resolved.crop.slug === lowest.crop.slug) ??
    resolvedPlantings[0]
  );
}

function manuallyVentedProfileOf(context: GenerationContext): GreenhouseProfile | null {
  const profile = greenhouseProfileOf(context.space);
  return profile !== null && ventingIsManual(profile) ? profile : null;
}

export function ruleGreenhouseVent(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  const { context } = builder;
  const profile = manuallyVentedProfileOf(context);
  if (profile === null) return;
  const today = todaysForecast(context);
  if (today === undefined) return;

  const lowest = firstToSuffer(ventCeilings(resolvedPlantings));
  if (lowest === null) return;
  pushOrHoldVent(builder, resolvedPlantings, profile, { day: today, lowest });
}

function ventTemplateFor(profile: GreenhouseProfile, spellDays: number): TemplateId {
  const span = spellDays > 1 ? 'greenhouse.vent.hot_spell' : 'greenhouse.vent.hot_day';
  return hasReadableThermometer(profile) ? span : `${span}_unread`;
}

function pushOrHoldVent(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
  profile: GreenhouseProfile,
  decision: VentDecision,
): void {
  const { context } = builder;
  const { day, lowest } = decision;
  const ceiling = lowest.target.ventilation_trigger_temp_c;
  const speaker = ventSpeaker(context, resolvedPlantings, day, lowest);
  if (speaker === undefined) return;

  const reason = ventHold(context, day, ceiling);
  if (reason !== null && !anOpenVentSpellCarriesOn(context, day, ceiling)) {
    hold(builder, 'greenhouse.vent', speaker, reason);
    return;
  }
  pushVentSpell(builder, speaker, profile, decision);
}

function pushVentSpell(
  builder: Builder,
  speaker: ResolvedPlanting,
  profile: GreenhouseProfile,
  decision: VentDecision,
): void {
  const { context } = builder;
  const { day, lowest } = decision;
  const ceiling = lowest.target.ventilation_trigger_temp_c;
  const last = lastDayOfTheVentingSpell(context.forecast.days, day, ceiling);
  const spell = context.forecast.days.spanning(day.date, last.date).datesHeld;
  const hottest = Math.max(
    ...[...context.forecast.days.narrowedTo(day.date, last.date).inDateOrder()].map(
      (one) => one.temperature_max_c,
    ),
  );
  const bounds = windowWithinFamilyLimits(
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
