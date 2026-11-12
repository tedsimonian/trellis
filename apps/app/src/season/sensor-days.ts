import {
  RECENT_RAIN_DAYS,
  addDays,
  calendarDaySchema,
  formatIsoDate,
  parseIsoDate,
  type CalendarDay,
  type SensorRainDay,
} from '@trellis/domain';
import { z } from 'zod';

export const SENSOR_DAYS_READ_BACK = 2 * RECENT_RAIN_DAYS;

export const NO_SENSOR_DAYS: readonly SensorRainDay[] = [];

const sensorRainDaySchema = z.object({
  date: calendarDaySchema,
  precipitation_mm: z.number().nonnegative(),
  coverage: z.number().min(0).max(1),
});

const storedSensorDaysSchema = z.array(sensorRainDaySchema);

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

function onePerDay(days: readonly SensorRainDay[]): readonly SensorRainDay[] {
  const best = new Map<CalendarDay, SensorRainDay>();
  for (const day of days) {
    const held = best.get(day.date);
    if (held === undefined || day.coverage > held.coverage) best.set(day.date, day);
  }
  return [...best.values()].sort((left, right) => left.date.localeCompare(right.date));
}

export function rainDaysFrom(rows: unknown): readonly SensorRainDay[] | null {
  const parsed = storedRowsSchema.safeParse(rows);
  if (!parsed.success) return null;
  return onePerDay(
    parsed.data.map((row) => ({
      date: row.local_date,
      precipitation_mm: row.value,
      coverage: row.coverage,
    })),
  );
}

export function sensorDaysFrom(stored: string | null): readonly SensorRainDay[] {
  if (stored === null) return NO_SENSOR_DAYS;
  try {
    return storedSensorDaysSchema.parse(JSON.parse(stored));
  } catch {
    return NO_SENSOR_DAYS;
  }
}

export function newerSensorDays(
  _read: readonly SensorRainDay[],
  held: readonly SensorRainDay[],
): readonly SensorRainDay[] {
  return held;
}

export function sameSensorDays(
  left: readonly SensorRainDay[],
  right: readonly SensorRainDay[],
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
