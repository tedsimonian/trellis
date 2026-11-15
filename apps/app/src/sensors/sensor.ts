import { sensorSourceSchema, type SensorSource } from '@trellis/domain';
import { z } from 'zod';

import { daysBetween, deviceDateOf, nearDayName } from '../model/calendar';

import {
  HEARD_FROM_YESTERDAY,
  heardFrom,
  NONE_YET,
  notHeardFromSince,
  sensorCount,
  stationOf,
  WAITING_FOR_THE_FIRST_READING,
} from './copy';

const MILLISECONDS_PER_MINUTE = 60_000;

const MINUTES_PER_DAY = 1440;

const ONE_DAY_BEFORE = 1;

export interface Sensor {
  readonly id: string;
  readonly label: string;
  readonly source: SensorSource;
  readonly vendorRef: string | null;
  readonly lastHeardAt: Date | null;
}

export const SENSOR_COLUMNS = 'id,label,source,vendor_ref,last_heard_at';

const sensorRowSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  source: sensorSourceSchema,
  vendor_ref: z.string().nullable(),
  last_heard_at: z.iso.datetime({ offset: true }).nullable(),
});

export function sensorsFrom(data: unknown): readonly Sensor[] {
  const rows = z.array(sensorRowSchema).parse(data);
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    source: row.source,
    vendorRef: row.vendor_ref,
    lastHeardAt: row.last_heard_at === null ? null : new Date(row.last_heard_at),
  }));
}

export function heardLine(sensor: Sensor, now: Date): string {
  if (sensor.lastHeardAt === null) return WAITING_FOR_THE_FIRST_READING;
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - sensor.lastHeardAt.getTime()) / MILLISECONDS_PER_MINUTE),
  );
  if (minutes < MINUTES_PER_DAY) return heardFrom(minutes);
  const heardOn = deviceDateOf(sensor.lastHeardAt);
  const today = deviceDateOf(now);
  if (daysBetween(heardOn, today) === ONE_DAY_BEFORE) return HEARD_FROM_YESTERDAY;
  return notHeardFromSince(nearDayName(heardOn, today));
}

function lowerFirst(line: string): string {
  return `${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

function sensorsLine(sensors: readonly Sensor[], now: Date): string {
  const [only] = sensors;
  if (only === undefined) return NONE_YET;
  if (sensors.length > 1) return sensorCount(sensors.length);
  return `${stationOf(only.source)} · ${lowerFirst(heardLine(only, now))}`;
}

export function sensorsCaptionOf(
  handle: { readonly ready: boolean; readonly sensors: readonly Sensor[] },
  now: Date,
): string | undefined {
  return handle.ready ? sensorsLine(handle.sensors, now) : undefined;
}
