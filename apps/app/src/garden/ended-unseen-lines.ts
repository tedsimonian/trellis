import type { CalendarDay, GardenSpace, Planting } from '@trellis/domain';

import { endedAfterLine, endedAroundUsualFrostLine, endedOnFrostLine } from './copy';
import { containerStoodIn } from './naming';

export function whereLines(space: GardenSpace, planting: Planting): readonly string[] {
  const where = containerStoodIn(space, planting.container_id);
  return where === null ? [] : [where];
}

/**
 * Words the night an ending was stored on. Only a frost the weather showed is called a frost; any
 * other stored night, including every one written before the app kept the difference, is the usual
 * date standing in for it.
 */
function endedNightLine(planting: Planting, night: CalendarDay): string {
  return planting.ended_on_seen === true
    ? endedOnFrostLine(night)
    : endedAroundUsualFrostLine(night);
}

export function endedUnseenLines(space: GardenSpace, planting: Planting): readonly string[] {
  const where = whereLines(space, planting);
  if (planting.last_clear_night !== undefined)
    return [...where, endedAfterLine(planting.last_clear_night)];
  if (planting.ended_on === undefined) return where;
  return [...where, endedNightLine(planting, planting.ended_on)];
}
