import { formatIsoDate, HOURS_PER_DAY, WINDOW_BOUNDS_BY_FAMILY } from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { TOO_LATE_TEMPLATE_ID } from '../too-late-notice.js';
import { heldForGoodFrom } from '../too-late-plants.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, push } from './builder.js';

const NOTICE_DAYS = WINDOW_BOUNDS_BY_FAMILY.end_of_life.minHours / HOURS_PER_DAY;

export function heldForGoodIn(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
): ReadonlyMap<string, Date> {
  const over = new Map<string, Date>();
  for (const resolved of resolvedPlantings) {
    const from = heldForGoodFrom(context, resolved);
    if (from !== null) over.set(resolved.planting.id, from);
  }
  return over;
}

export function ruleTooLateNotice(builder: Builder, resolved: ResolvedPlanting, from: Date): void {
  const { context } = builder;
  const day = passDay(context);
  if (context.toldTooLate.has(resolved.planting.id)) return;
  const bounds = windowFor('end_of_life', day, NOTICE_DAYS);
  push(builder, {
    planting_id: resolved.planting.id,
    family: 'end_of_life',
    rule_id: TOO_LATE_TEMPLATE_ID,
    template_id: TOO_LATE_TEMPLATE_ID,
    slot_values: { plant_name: resolved.crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [],
      crop_version: resolved.crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing this plant can still be asked to do this year would let it crop, from ${formatIsoDate(from)}`,
    },
  });
}
