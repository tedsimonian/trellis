import { type CropRecord } from '@trellis/crop-schema/pure';
import { DAYS_PER_WEEK, type Planting } from '@trellis/domain';
import { passDay, type ResolvedPlanting } from '../context.js';
import { isUnderCover, stageWanting } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, containerLabel, push } from './builder.js';

function supportJobFor(crop: CropRecord, planting: Planting): 'support.stake' | 'support.tie' {
  if (crop.suitability.support_required !== 'stake') return 'support.stake';
  const firstStage = crop.stages.findIndex((stage) => stage.actions.includes('support'));
  const current = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  return firstStage >= 0 && current > firstStage ? 'support.tie' : 'support.stake';
}

export function ruleSupport(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  if (stageWanting(crop, planting, 'support') === null) return;
  if (isUnderCover(crop, planting)) return;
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
