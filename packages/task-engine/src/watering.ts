import {
  type CalendarDay,
  type Planting,
  type TaskFamily,
  watersThePlant,
  withWatering,
} from '@trellis/domain';

export function plantingAfterWatering(
  planting: Planting,
  family: TaskFamily,
  on: CalendarDay,
): Planting {
  if (!watersThePlant(family)) return planting;
  return withWatering(planting, on);
}

export function lastWateredAcross(plantings: readonly Planting[]): CalendarDay | null {
  let latest: CalendarDay | null = null;
  for (const planting of plantings) {
    const on = planting.last_watered_on;
    if (on !== undefined && (latest === null || on > latest)) latest = on;
  }
  return latest;
}
