import { type CalendarDay } from '@trellis/domain';
import { passDay, type ResolvedPlanting } from '../context.js';
import {
  coveredNightToCheck,
  FROST_CHECK_DAYS,
  FROST_CHECK_TEMPLATE,
} from '../frost-protection.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, containerLabel, push } from './builder.js';

function nightToAskAbout(builder: Builder, resolved: ResolvedPlanting): CalendarDay | null {
  if (resolved.planting.status !== 'active') return null;
  return coveredNightToCheck(resolved.planting, builder.context.today);
}

export function ruleFrostCheck(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const night = nightToAskAbout(builder, resolved);
  if (night === null) return;
  const { crop, planting } = resolved;
  const bounds = windowFor('observe.confirm', passDay(context), FROST_CHECK_DAYS);
  push(
    builder,
    {
      planting_id: planting.id,
      family: 'observe.confirm',
      rule_id: FROST_CHECK_TEMPLATE,
      template_id: FROST_CHECK_TEMPLATE,
      slot_values: {
        crop_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        covered_on: night,
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: crop.version,
        weather_rows: [],
        observations: [],
        precondition: `the gardener covered the ${crop.slug} against the frost on ${night}, and has not said how it came through`,
      },
    },
    ':frost_check',
  );
}
