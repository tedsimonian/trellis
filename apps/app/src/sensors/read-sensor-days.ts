import type { CalendarDay, SensorRainDay } from '@trellis/domain';

import { readSensorDayRows } from '../backend/sensors';
import { rainDaysFrom } from '../store/sensor-days';

export async function readSensorRainDays(
  spaceId: string,
  since: CalendarDay,
  today: CalendarDay,
): Promise<readonly SensorRainDay[] | null> {
  const read = await readSensorDayRows(spaceId, since, today);
  return read === null ? null : rainDaysFrom(read.rows, read.movedOn);
}
