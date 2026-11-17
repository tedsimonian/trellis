import { type CropRecord, type GreenhouseTarget } from '@trellis/crop-schema/pure';
import { type GreenhouseProfile, lastUsableDate, type SlotValue } from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import {
  greenhouseProfileOf,
  greenhouseTargetFor,
  hasReadableThermometer,
  isUnheated,
} from '../greenhouse.js';
import { stageFor } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, hold, push } from './builder.js';
import type { TemplateId } from '../templates.js';

const UNTIMED_STAGE_DAYS = 14;

interface ConditionCard {
  readonly templateId: TemplateId;
  readonly slotValues: Record<string, SlotValue>;
}

function activeGreenhouseOf(
  context: GenerationContext,
  planting: ResolvedPlanting['planting'],
): GreenhouseProfile | null {
  return planting.status === 'active' ? greenhouseProfileOf(context.space) : null;
}

function conditionTargetFor(
  builder: Builder,
  resolved: ResolvedPlanting,
): GreenhouseTarget | undefined {
  const { crop, planting } = resolved;
  const profile = activeGreenhouseOf(builder.context, planting);
  if (profile === null) return undefined;
  if (!hasReadableThermometer(profile)) {
    hold(
      builder,
      'greenhouse.condition',
      resolved,
      'the greenhouse has no thermometer, so a temperature to hold it to is one the gardener cannot check',
    );
    return undefined;
  }
  const target = greenhouseTargetFor(crop, planting.current_stage_key);
  if (target === undefined) {
    hold(
      builder,
      'greenhouse.condition',
      resolved,
      `no curated greenhouse target for the ${planting.current_stage_key} stage, so the engine has no number to state`,
    );
  }
  return target;
}

function stageDaysOf(crop: CropRecord, stageKey: string): number {
  return stageFor(crop, stageKey)?.typical_duration_days?.max ?? UNTIMED_STAGE_DAYS;
}

function doneAndStillStanding(
  context: GenerationContext,
  plantingId: string,
  card: ConditionCard,
): boolean {
  return (context.completedInWindow ?? []).some(
    (task) =>
      task.planting_id === plantingId &&
      task.template_id === card.templateId &&
      lastUsableDate(task) >= context.today &&
      Object.entries(card.slotValues).every(([key, value]) => task.slot_values[key] === value),
  );
}

function conditionCardFor(
  context: GenerationContext,
  crop: CropRecord,
  target: GreenhouseTarget,
): ConditionCard {
  if (isUnheated(context.space)) {
    return {
      templateId: 'greenhouse.condition.vent_above',
      slotValues: { day_temp_max: target.air_temp_day_c.max },
    };
  }
  return {
    templateId: 'greenhouse.condition.hold_band',
    slotValues: {
      plant_name: crop.common_name.toLowerCase(),
      day_temp_min: target.air_temp_day_c.min,
      day_temp_max: target.air_temp_day_c.max,
      night_temp_min: target.air_temp_night_c.min,
      night_temp_max: target.air_temp_night_c.max,
      damage_temp_min: target.damage_temp_min_c,
    },
  };
}

export function ruleGreenhouseCondition(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const target = conditionTargetFor(builder, resolved);
  if (target === undefined) return;
  const card = conditionCardFor(context, crop, target);
  if (doneAndStillStanding(context, planting.id, card)) return;
  const stageDays = stageDaysOf(crop, planting.current_stage_key);
  const bounds = windowFor('greenhouse.condition', passDay(context), stageDays);

  push(builder, {
    planting_id: planting.id,
    family: 'greenhouse.condition',
    rule_id: 'greenhouse.condition.hold_band',
    template_id: card.templateId,
    slot_values: card.slotValues,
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
