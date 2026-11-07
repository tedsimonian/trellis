import { DAYS_PER_WEEK } from '@trellis/domain';
import { passDay, type ResolvedPlanting } from '../context.js';
import { isUnderCover, stageWanting } from '../stage.js';
import { windowFor } from '../window-band.js';
import { type Builder, containerLabel, growsInAPlanter, push, spacingSlots } from './builder.js';
import type { TemplateId } from '../templates.js';

interface ThinCopy {
  readonly templateId: TemplateId;
  readonly citedField: string;
}

function thinCopyFor(builder: Builder, item: ResolvedPlanting): ThinCopy {
  if (isUnderCover(item.crop, item.planting)) {
    return { templateId: 'thin.seedlings_indoors', citedField: 'sowing.propagation_methods' };
  }
  return {
    templateId: growsInAPlanter(builder.context, item.planting)
      ? 'thin.seedlings_planter'
      : 'thin.seedlings',
    citedField: 'sowing.spacing_in_row_cm',
  };
}

export function ruleThin(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'thin') === null) return;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;

  const bounds = windowFor('thin', passDay(context), DAYS_PER_WEEK);
  const copy = thinCopyFor(builder, item);
  push(builder, {
    planting_id: planting.id,
    family: 'thin',
    rule_id: 'thin.seedlings',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, item, spacing),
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
