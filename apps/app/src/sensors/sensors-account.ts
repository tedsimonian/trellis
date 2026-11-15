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

// Every space of an account stands at the account's one place, so any minted space names it.
export async function readPlace(): Promise<string | null> {
  const [minted] = Object.values(await readIdentities());
  return minted === undefined ? null : readSpaceLocation(minted.space);
}

// The signed-in role holds no write privilege on `sensors`, so each write goes through a `SECURITY DEFINER` function that takes the profile from the session. `add_sensor` lands on the same row for the same `p_client_key`, so a retry never makes two.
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
