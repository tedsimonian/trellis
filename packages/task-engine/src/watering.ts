import {
  type CalendarDay,
  CUBIC_CM_PER_LITRE,
  DAYS_PER_WEEK,
  type Planting,
  type TaskCandidate,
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

// The depth a planter's cadence is a proportion of: decisions/0044.
const BED_DEPTH_CM = 30;

function depthFromVolume(container: {
  readonly length_cm?: number | undefined;
  readonly width_cm?: number | undefined;
  readonly volume_l?: number | undefined;
}): number | null {
  const { length_cm, width_cm, volume_l } = container;
  if (volume_l === undefined || length_cm === undefined || width_cm === undefined) return null;
  return (volume_l * CUBIC_CM_PER_LITRE) / (length_cm * width_cm);
}

export function mixDepthCm(container: {
  readonly depth_cm?: number | undefined;
  readonly length_cm?: number | undefined;
  readonly width_cm?: number | undefined;
  readonly volume_l?: number | undefined;
}): number | null {
  return container.depth_cm ?? depthFromVolume(container);
}

export function planterCadenceDays(stageCadenceDays: number, depthCm: number | null): number {
  const belowBed = stageCadenceDays - 1;
  const byDepth =
    depthCm === null ? belowBed : Math.round((stageCadenceDays * depthCm) / BED_DEPTH_CM);
  return Math.max(1, Math.min(belowBed, byDepth));
}

// Millimetres of water a centimetre of bed mix holds for the roots: decisions/0090.
const BED_WATER_HELD_MM_PER_CM = 1.25;

export function bedDoseCapMm(depthCm: number): number {
  return depthCm * BED_WATER_HELD_MM_PER_CM;
}

export function bedCadenceDays(
  stageCadenceDays: number,
  weeklyNeedMm: number,
  depthCm: number | null,
): number {
  if (depthCm === null) return stageCadenceDays;
  const byCap = Math.floor(bedDoseCapMm(depthCm) / (weeklyNeedMm / DAYS_PER_WEEK));
  return Math.max(1, Math.min(stageCadenceDays, byCap));
}

export const PLANTING_IDS_SLOT = 'planting_ids';

export function plantingIdsWateredBy(
  candidate: Pick<TaskCandidate, 'planting_id' | 'slot_values'>,
): readonly string[] {
  const named = candidate.slot_values[PLANTING_IDS_SLOT];
  if (typeof named === 'string') return named.split(',');
  return candidate.planting_id === null ? [] : [candidate.planting_id];
}
