import { type CropRecord } from '@trellis/crop-schema/pure';
import { DAYS_PER_WEEK } from '@trellis/domain';
import { passDay, type ResolvedPlanting } from '../context.js';
import { stageWanting } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, push } from './builder.js';

function hasSeparateFlowers(crop: CropRecord): boolean {
  const sexes = new Set(crop.flower_sexes);
  return sexes.has('male') && sexes.has('female');
}

export function rulePollinate(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  if (stageWanting(crop, planting, 'pollinate') === null) return;
  if (!hasSeparateFlowers(crop)) return;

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
