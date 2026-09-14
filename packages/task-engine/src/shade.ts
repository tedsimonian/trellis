import { putsShadeUp, withShadeUp, type Planting, type TaskFamily } from '@trellis/domain';

export function plantingAfterShading(
  planting: Planting,
  family: TaskFamily,
  until: string,
): Planting {
  if (!putsShadeUp(family)) return planting;
  return withShadeUp(planting, until);
}

export function shadeStandingUntil(plantings: readonly Planting[]): string | null {
  let furthest: string | null = null;
  for (const planting of plantings) {
    const until = planting.shade_up_until;
    if (until !== undefined && (furthest === null || until > furthest)) furthest = until;
  }
  return furthest;
}
