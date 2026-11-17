import { differenceInDays, parseIsoDate, DAYS_PER_WEEK } from '@trellis/domain';
import type { CropStage } from '@trellis/crop-schema/pure';
import { passDay, type ResolvedPlanting } from '../context.js';
import { isUnderCover, stageWanting } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, containerLabel, growsInAPlanter, push, spacingSlots } from './builder.js';
import type { TemplateId } from '../templates.js';

interface ThinCopy {
  readonly templateId: TemplateId;
  readonly citedField: string;
}

function thinCopyFor(builder: Builder, resolved: ResolvedPlanting): ThinCopy {
  if (isUnderCover(resolved.crop, resolved.planting)) {
    return { templateId: 'thin.seedlings_indoors', citedField: 'sowing.propagation_methods' };
  }
  return {
    templateId: growsInAPlanter(builder.context, resolved.planting)
      ? 'thin.seedlings_planter'
      : 'thin.seedlings',
    citedField: 'sowing.spacing_in_row_cm',
  };
}

function daysSinceStageBegan(builder: Builder, resolved: ResolvedPlanting): number {
  return differenceInDays(
    parseIsoDate(resolved.planting.stage_entered_on),
    parseIsoDate(builder.context.today),
  );
}

function firstTrueLeavesAreOpen(
  builder: Builder,
  resolved: ResolvedPlanting,
  stage: CropStage,
): boolean {
  if (stage.stage_key !== 'germinated') return true;
  const stageLength = stage.typical_duration_days?.min ?? 0;
  return daysSinceStageBegan(builder, resolved) >= stageLength;
}

export function ruleThin(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const stage = stageWanting(crop, planting, 'thin');
  if (stage === null) return;
  if (!firstTrueLeavesAreOpen(builder, resolved, stage)) return;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;

  const bounds = windowFor('thin', passDay(context), DAYS_PER_WEEK);
  const copy = thinCopyFor(builder, resolved);
  push(builder, {
    planting_id: planting.id,
    family: 'thin',
    rule_id: 'thin.seedlings',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, resolved, spacing),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [copy.citedField],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the seedlings are still crowded',
    },
  });
}
