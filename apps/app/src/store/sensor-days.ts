import {
  RECENT_RAIN_DAYS,
  addDays,
  bestSensorRainDays,
  calendarDaySchema,
  formatIsoDate,
  parseIsoDate,
  type CalendarDay,
  type SensorRainDay,
  wholeSensorDays,
} from '@trellis/domain';
import { z } from 'zod';

const SENSOR_DAYS_READ_BACK = 2 * RECENT_RAIN_DAYS;

export const NO_SENSOR_DAYS: readonly SensorRainDay[] = [];

const sensorRainDaySchema = z.object({
  date: calendarDaySchema,
  precipitation_mm: z.number().nonnegative(),
  coverage: z.number().min(0).max(1),
});

const storedSensorDaysSchema = z.object({
  movedOn: calendarDaySchema.nullable(),
  days: z.array(sensorRainDaySchema),
});

export interface StoredSensorDays {
  readonly movedOn: CalendarDay | null;
  readonly days: readonly SensorRainDay[];
}

export const NO_STORED_SENSOR_DAYS: StoredSensorDays = { movedOn: null, days: NO_SENSOR_DAYS };

export function sensorDaysMovedOn(today: CalendarDay): StoredSensorDays {
  return { movedOn: today, days: NO_SENSOR_DAYS };
}

export function sensorDaysAfterMove(
  stored: Pick<StoredSensorDays, 'movedOn'>,
  read: readonly SensorRainDay[],
): readonly SensorRainDay[] {
  const { movedOn } = stored;
  return movedOn === null ? read : read.filter((day) => day.date > movedOn);
}

const storedRowsSchema = z.array(
  z.object({
    local_date: calendarDaySchema,
    value: z.number().nonnegative(),
    coverage: z.number().min(0).max(1),
  }),
);

export function sensorDaysSince(today: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(today), -SENSOR_DAYS_READ_BACK));
}

export function rainDaysFrom(
  rows: unknown,
  movedOn: CalendarDay | null,
): readonly SensorRainDay[] | null {
  const parsed = storedRowsSchema.safeParse(rows);
  if (!parsed.success) return null;
  return sensorDaysAfterMove(
    { movedOn },
    bestSensorRainDays(
      parsed.data.map((row) => ({
        date: row.local_date,
        precipitation_mm: row.value,
        coverage: row.coverage,
      })),
    ),
  );
}

export function sensorDaysFrom(stored: string | null): StoredSensorDays {
  if (stored === null) return NO_STORED_SENSOR_DAYS;
  try {
    return storedSensorDaysSchema.parse(JSON.parse(stored));
  } catch {
    return NO_STORED_SENSOR_DAYS;
  }
}

export function newerSensorDays(
  _read: StoredSensorDays,
  current: StoredSensorDays,
): StoredSensorDays {
  return current;
}

export function sameSensorDays(
  left: readonly SensorRainDay[],
  right: readonly SensorRainDay[],
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function sensorDaysMovePlan(
  current: readonly SensorRainDay[],
  read: readonly SensorRainDay[],
): boolean {
  return wholeSensorDays(current).length > 0 || wholeSensorDays(read).length > 0;
}
