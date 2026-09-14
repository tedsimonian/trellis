import {
  type CalendarDay,
  type Planting,
  putsShadeUp,
  type TaskFamily,
  withShadeUp,
} from '@trellis/domain';

export function plantingAfterShading(
  planting: Planting,
  family: TaskFamily,
  until: CalendarDay,
): Planting {
  if (!putsShadeUp(family)) return planting;
  return withShadeUp(planting, until);
}

export function shadeStandingUntil(plantings: readonly Planting[]): CalendarDay | null {
  let furthest: CalendarDay | null = null;
  for (const planting of plantings) {
    const until = planting.shade_up_until;
    if (until !== undefined && (furthest === null || until > furthest)) furthest = until;
  }
  return furthest;
}
