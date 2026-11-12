import {
  addDays,
  calendarDay,
  calendarDaySchema,
  formatIsoDate,
  parseIsoDate,
  RECENT_RAIN_DAYS,
  type CalendarDay,
  type SensorRainDay,
} from '@trellis/domain';
import { z } from 'zod';

import { readOne, readRows, type EngineClient } from '../supabase.js';
import { localHourIn } from '../timezone.js';

export const SENSOR_PULL_LOCAL_HOUR = 3;

export const RAIN_QUANTITY = 'rain_mm';

const spaceLocationRowSchema = z.object({ location_id: z.uuid() });

const sensorDayRowSchema = z.object({
  local_date: z.string().transform(calendarDay),
  value: z.number(),
  coverage: z.number(),
});

type SensorDayRow = z.infer<typeof sensorDayRowSchema>;

function betterReading(row: SensorDayRow, held: SensorDayRow): boolean {
  if (row.coverage !== held.coverage) return row.coverage > held.coverage;
  return row.value > held.value;
}

function bestSensorRainDays(rows: readonly SensorDayRow[]): readonly SensorRainDay[] {
  const bestByDate = new Map<CalendarDay, SensorDayRow>();
  for (const row of rows) {
    const held = bestByDate.get(row.local_date);
    if (held === undefined || betterReading(row, held)) bestByDate.set(row.local_date, row);
  }
  return [...bestByDate.values()].map((row) => ({
    date: row.local_date,
    precipitation_mm: row.value,
    coverage: row.coverage,
  }));
}

// Remove once 0095_sensors_and_their_days is applied to the live database.
const TABLE_NOT_FOUND_CODES: ReadonlySet<string> = new Set(['PGRST205', '42P01']);

function isTableNotFound(error: { readonly code: string } | null): boolean {
  return error !== null && TABLE_NOT_FOUND_CODES.has(error.code);
}

export async function readSensorRainDays(
  client: EngineClient,
  spaceId: string,
  today: CalendarDay,
): Promise<readonly SensorRainDay[]> {
  const space = await readOne(
    'garden_spaces',
    () => client.from('garden_spaces').select('location_id').eq('id', spaceId),
    spaceLocationRowSchema,
  );
  if (space === null) return [];
  const from = formatIsoDate(addDays(parseIsoDate(today), -RECENT_RAIN_DAYS));
  const rows = await readRows(
    'sensor_days',
    async () => {
      const response = await client
        .from('sensor_days')
        .select('local_date,value,coverage,sensors!inner(location_id)')
        .eq('quantity', RAIN_QUANTITY)
        .eq('sensors.location_id', space.location_id)
        .gte('local_date', from)
        .lt('local_date', today);
      if (!isTableNotFound(response.error)) return response;
      console.warn(`sensor_days: ${response.error?.message}; planning without sensor days.`);
      return { data: [], error: null };
    },
    sensorDayRowSchema,
  );
  return bestSensorRainDays(rows);
}

const pulledSensorRowSchema = z.object({
  id: z.uuid(),
  vendor_ref: z.string().min(1),
  locations: z.object({ timezone: z.string().min(1) }),
});

export interface PulledSensor {
  readonly id: string;
  readonly mac: string;
  readonly timeZone: string;
}

export function sensorsDueAt(
  sensors: readonly PulledSensor[],
  at: Date,
  localHour: number,
): readonly PulledSensor[] {
  return sensors.filter((sensor) => localHourIn(sensor.timeZone, at) === localHour);
}

export async function readEcowittSensors(client: EngineClient): Promise<readonly PulledSensor[]> {
  const rows = await readRows(
    'sensors',
    async () => {
      const response = await client
        .from('sensors')
        .select('id,vendor_ref,locations!inner(timezone)')
        .eq('source', 'ecowitt')
        .not('vendor_ref', 'is', null)
        .order('id');
      return isTableNotFound(response.error) ? { data: [], error: null } : response;
    },
    pulledSensorRowSchema,
  );
  return rows.map((row) => ({
    id: row.id,
    mac: row.vendor_ref,
    timeZone: row.locations.timezone,
  }));
}

const sealedKeysRowSchema = z.object({
  ciphertext: z.string().min(1),
  key_version: z.number().int(),
});

export async function readSealedKeys(client: EngineClient, sensorId: string) {
  return readOne(
    'sensor_secrets',
    () => client.from('sensor_secrets').select('ciphertext,key_version').eq('sensor_id', sensorId),
    sealedKeysRowSchema,
  );
}

const heldDayRowSchema = z.object({ local_date: calendarDaySchema, coverage: z.number() });

export async function readHeldRainDays(
  client: EngineClient,
  sensorId: string,
  from: CalendarDay,
): Promise<readonly z.infer<typeof heldDayRowSchema>[]> {
  return readRows(
    'sensor_days',
    () =>
      client
        .from('sensor_days')
        .select('local_date,coverage')
        .eq('sensor_id', sensorId)
        .eq('quantity', RAIN_QUANTITY)
        .gte('local_date', from),
    heldDayRowSchema,
  );
}
