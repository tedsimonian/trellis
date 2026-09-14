import { watersThePlant, withWatering, type Planting, type TaskFamily } from '@trellis/domain';

export function plantingAfterWatering(
  planting: Planting,
  family: TaskFamily,
  on: string,
): Planting {
  if (!watersThePlant(family)) return planting;
  return withWatering(planting, on);
}

export function lastWateredAcross(plantings: readonly Planting[]): string | null {
  let latest: string | null = null;
  for (const planting of plantings) {
    const on = planting.last_watered_on;
    if (on !== undefined && (latest === null || on > latest)) latest = on;
  }
  return latest;
}
