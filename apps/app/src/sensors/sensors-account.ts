import { SENSOR_DAY_COVERAGE_FLOOR } from '@trellis/domain';

import { supabase } from '../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../garden/writes/write-timeout';
import { readIdentities } from '../garden/sync/identity-store';
import { readSpaceLocation } from '../garden/sync/read-sensor-days';

import { SENSOR_COLUMNS, sensorsFrom, type Sensor } from './sensor';

const READ_TIMEOUT_MS = 10_000;

// Row level security limits `sensors` to the caller's own rows.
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

/**
 * Reads the account's place from any one of its spaces, since every space of an account stands at
 * its one place. Answers null until a space is minted.
 */
export async function readPlace(): Promise<string | null> {
  const [minted] = Object.values(await readIdentities());
  return minted === undefined ? null : readSpaceLocation(minted.space);
}

/**
 * Adds a sensor and answers its id. `add_sensor` answers the same row for the same `clientKey`, so
 * a retry never makes two.
 */
export async function addSensor(
  clientKey: string,
  label: string,
  vendorRef: string,
  placeId: string,
): Promise<string> {
  const { data, error } = await supabase
    .rpc('add_sensor', {
      p_client_key: clientKey,
      p_label: label,
      p_source: 'ecowitt',
      p_vendor_ref: vendorRef,
      p_location_id: placeId,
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
