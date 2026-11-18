import {
  calendarDaySchema,
  SENSOR_DAY_COVERAGE_FLOOR,
  sensorSourceSchema,
  type CalendarDay,
  type SensorSource,
} from '@trellis/domain';
import { z } from 'zod';

import { supabase } from './supabase';
import { READ_TIMEOUT_MS, WRITE_TIMEOUT_MS } from './timeouts';

export interface Sensor {
  readonly id: string;
  readonly label: string;
  readonly source: SensorSource;
  readonly vendorRef: string | null;
  readonly createdAt: Date;
  readonly newestDay: CalendarDay | null;
}

const SENSOR_COLUMNS = 'id,label,source,vendor_ref,created_at,sensor_days(local_date)';

const sensorRowSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  source: sensorSourceSchema,
  vendor_ref: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  sensor_days: z.array(z.object({ local_date: calendarDaySchema })),
});

function sensorsFrom(data: unknown): readonly Sensor[] {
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

export async function readSensors(): Promise<readonly Sensor[]> {
  const { data, error } = await supabase
    .from('sensors')
    .select(SENSOR_COLUMNS)
    .eq('sensor_days.quantity', 'rain_mm')
    .gte('sensor_days.coverage', SENSOR_DAY_COVERAGE_FLOOR)
    .order('created_at', { ascending: true })
    .order('local_date', { referencedTable: 'sensor_days', ascending: false })
    .limit(1, { referencedTable: 'sensor_days' })
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  if (error !== null) throw new Error(error.message);
  return sensorsFrom(data);
}

const spacePlaceRowSchema = z.object({
  location_id: z.string().min(1),
  locations: z.object({ moved_on: calendarDaySchema.nullable() }),
});

interface SpacePlace {
  readonly locationId: string;
  readonly movedOn: CalendarDay | null;
}

async function readSpacePlace(spaceId: string): Promise<SpacePlace | null> {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select('location_id,locations!inner(moved_on)')
    .eq('id', spaceId)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS))
    .maybeSingle();
  if (error !== null) return null;
  const parsed = spacePlaceRowSchema.safeParse(data);
  return parsed.success
    ? { locationId: parsed.data.location_id, movedOn: parsed.data.locations.moved_on }
    : null;
}

export async function readSpaceLocation(spaceId: string): Promise<string | null> {
  return (await readSpacePlace(spaceId))?.locationId ?? null;
}

export interface SensorDayRows {
  readonly rows: unknown;
  readonly movedOn: CalendarDay | null;
}

/**
 * Reads the rain days the sensors at a space's place measured from `since` up to the day before
 * `today`, with the day the place last moved. Answers null when either read fails.
 */
export async function readSensorDayRows(
  spaceId: string,
  since: CalendarDay,
  today: CalendarDay,
): Promise<SensorDayRows | null> {
  const place = await readSpacePlace(spaceId);
  if (place === null) return null;
  const { data, error } = await supabase
    .from('sensor_days')
    .select('local_date,value,coverage,sensors!inner(location_id)')
    .eq('quantity', 'rain_mm')
    .eq('sensors.location_id', place.locationId)
    .gte('local_date', since)
    .lt('local_date', today)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return error === null ? { rows: data, movedOn: place.movedOn } : null;
}

export interface SensorToAdd {
  readonly clientKey: string;
  readonly label: string;
  readonly vendorRef: string;
  readonly placeId: string;
}

/**
 * Adds a sensor and answers its id. `add_sensor` answers the same row for the same `clientKey`, so
 * a retry never makes two.
 */
export async function addSensor(sensor: SensorToAdd): Promise<string> {
  const { data, error } = await supabase
    .rpc('add_sensor', {
      p_client_key: sensor.clientKey,
      p_label: sensor.label,
      p_source: 'ecowitt',
      p_vendor_ref: sensor.vendorRef,
      p_location_id: sensor.placeId,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  if (error !== null) throw new Error(error.message);
  return data;
}

export async function renameSensor(sensorId: string, label: string): Promise<void> {
  const { error } = await supabase
    .rpc('rename_sensor', { p_sensor: sensorId, p_label: label })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  if (error !== null) throw new Error(error.message);
}

export async function removeSensor(sensorId: string): Promise<void> {
  const { error } = await supabase
    .rpc('remove_sensor', { p_sensor: sensorId })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  if (error !== null) throw new Error(error.message);
}
