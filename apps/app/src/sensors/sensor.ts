import {
  RECENT_RAIN_DAYS,
  addDays,
  calendarDaySchema,
  formatIsoDate,
  formatMeasurement,
  parseIsoDate,
  sensorSourceSchema,
  wholeSensorDays,
  type CalendarDay,
  type SensorRainDay,
  type SensorSource,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { daysBetween, deviceDateOf, nearDayName } from '../model/calendar';
import { sentenceCase } from '../model/words';

import {
  checkSensors,
  FIRST_READINGS_ARRIVE_OVERNIGHT,
  NO_RAIN_READINGS_YET,
  NONE_YET,
  NOT_A_FULL_DAY,
  noNewRainSince,
  rainUpTo,
  sensorCount,
} from './copy';

const MILLISECONDS_PER_HOUR = 3_600_000;

const FIRST_READINGS_HOURS = 36;

const QUIET_AFTER_DAYS = 2;

export interface Sensor {
  readonly id: string;
  readonly label: string;
  readonly source: SensorSource;
  readonly vendorRef: string | null;
  readonly createdAt: Date;
  readonly newestDay: CalendarDay | null;
}

export const SENSOR_COLUMNS = 'id,label,source,vendor_ref,created_at,sensor_days(local_date)';

const sensorRowSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  source: sensorSourceSchema,
  vendor_ref: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  sensor_days: z.array(z.object({ local_date: calendarDaySchema })),
});

export function sensorsFrom(data: unknown): readonly Sensor[] {
  const rows = z.array(sensorRowSchema).parse(data);
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    source: row.source,
    vendorRef: row.vendor_ref,
    createdAt: new Date(row.created_at),
    newestDay:
      row.sensor_days
        .map((day) => day.local_date)
        .sort()
        .at(-1) ?? null,
  }));
}

interface SensorLine {
  readonly line: string;
  readonly quiet: boolean;
}

function lineOf(sensor: Sensor, now: Date): SensorLine {
  if (sensor.newestDay === null) {
    const hours = (now.getTime() - sensor.createdAt.getTime()) / MILLISECONDS_PER_HOUR;
    return hours < FIRST_READINGS_HOURS
      ? { line: FIRST_READINGS_ARRIVE_OVERNIGHT, quiet: false }
      : { line: NO_RAIN_READINGS_YET, quiet: true };
  }
  const today = deviceDateOf(now);
  const day = nearDayName(sensor.newestDay, today);
  const age = daysBetween(sensor.newestDay, today) ?? 0;
  return age > QUIET_AFTER_DAYS
    ? { line: noNewRainSince(day), quiet: true }
    : { line: rainUpTo(day), quiet: false };
}

export function heardLine(sensor: Sensor, now: Date): string {
  return lineOf(sensor, now).line;
}

export function isQuiet(sensor: Sensor, now: Date): boolean {
  return lineOf(sensor, now).quiet;
}

export function sensorsCaptionOf(
  handle: { readonly ready: boolean; readonly sensors: readonly Sensor[] },
  now: Date,
): string | undefined {
  if (!handle.ready) return undefined;
  const [only] = handle.sensors;
  if (only === undefined) return NONE_YET;
  const count = handle.sensors.length;
  if (count === 1) return heardLine(only, now);
  const due = handle.sensors.filter((sensor) => isQuiet(sensor, now)).length;
  return due > 0 ? checkSensors(due, count) : sensorCount(count);
}

export interface RainDayLine {
  readonly day: CalendarDay;
  readonly name: string;
  readonly amount: string;
}

export interface RainWeek {
  readonly total: string | null;
  readonly forecastDays: number;
  readonly lines: readonly RainDayLine[];
}

export function rainWeek(
  days: readonly SensorRainDay[],
  today: CalendarDay,
  units: UnitPreferences,
): RainWeek {
  const whole = new Map(wholeSensorDays(days).map((day) => [day.date, day.precipitation_mm]));
  const show = (millimetres: number): string =>
    formatMeasurement({ value: millimetres, unit: 'mm' }, units);
  const lines = Array.from({ length: RECENT_RAIN_DAYS }, (_, index) => {
    const day = formatIsoDate(addDays(parseIsoDate(today), -(index + 1)));
    const millimetres = whole.get(day);
    return {
      day,
      name: sentenceCase(nearDayName(day, today)),
      amount: millimetres === undefined ? NOT_A_FULL_DAY : show(millimetres),
    };
  });
  const measured = lines.flatMap(({ day }) => whole.get(day) ?? []);
  const total = measured.length === 0 ? null : show(measured.reduce((sum, mm) => sum + mm, 0));
  return { total, forecastDays: lines.length - measured.length, lines };
}
