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
const REFERENCE_BED_DEPTH_CM = 30;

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

/**
 * Gives a planter's watering cadence in days, shorter than a bed's: the stage's cadence in
 * proportion to its mix depth over the bed depth the stage cadences were written for, at least a
 * day under the stage's cadence, and never under a day.
 *
 * @param depthCm - The mix depth, or null where it is not known. A planter of unknown depth is
 * watered a day sooner than the stage's cadence, since the depth is not guessed.
 */
export function planterCadenceDays(stageCadenceDays: number, depthCm: number | null): number {
  const belowBed = stageCadenceDays - 1;
  const byDepth =
    depthCm === null ? belowBed : Math.round((stageCadenceDays * depthCm) / REFERENCE_BED_DEPTH_CM);
  return Math.max(1, Math.min(belowBed, byDepth));
}

// Millimetres of water a centimetre of bed mix holds for the roots: decisions/0090.
const BED_WATER_HELD_MM_PER_CM = 1.25;

function bedDoseCapMm(depthCm: number): number {
  return depthCm * BED_WATER_HELD_MM_PER_CM;
}

/**
 * Gives a bed's watering cadence in days, shortened when one watering would give more than its mix
 * holds, so the week's water goes on in smaller doses. The water held per centimetre of depth is
 * the usual extension figure for a loam.
 *
 * @param depthCm - The mix depth, or null where it is not known, which leaves the stage's cadence
 * alone.
 */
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
