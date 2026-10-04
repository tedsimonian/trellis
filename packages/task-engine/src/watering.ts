import {
  type CalendarDay,
  type Container,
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

const EVERY_DAY = 1;
const EVERY_OTHER_DAY = 2;

const SHALLOW_PLANTER_CM = 10;
const MEDIUM_PLANTER_CM = 30;
const SMALL_PLANTER_LITRES = 2;
const MEDIUM_PLANTER_LITRES = 15;

function capFor(
  size: number | undefined,
  shallowBelow: number,
  mediumBelow: number,
): number | null {
  if (size === undefined) return null;
  if (size < shallowBelow) return EVERY_DAY;
  return size < mediumBelow ? EVERY_OTHER_DAY : null;
}

function cadenceCapFor(container: Container): number | null {
  if (container.depth_cm !== undefined) {
    return capFor(container.depth_cm, SHALLOW_PLANTER_CM, MEDIUM_PLANTER_CM);
  }
  return capFor(container.volume_l, SMALL_PLANTER_LITRES, MEDIUM_PLANTER_LITRES);
}

export function cadenceForContainer(
  container: Container | undefined,
  stageCadence: number,
): number {
  if (container?.kind !== 'container') return stageCadence;
  const cap = cadenceCapFor(container);
  return cap === null ? stageCadence : Math.min(stageCadence, cap);
}
