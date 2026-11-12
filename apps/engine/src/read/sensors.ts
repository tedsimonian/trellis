import {
  addDays,
  calendarDay,
  formatIsoDate,
  parseIsoDate,
  RECENT_RAIN_DAYS,
  type CalendarDay,
  type SensorRainDay,
} from '@trellis/domain';
import { z } from 'zod';

import { readOne, readRows, type EngineClient } from '../supabase.js';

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
        .eq('quantity', 'rain_mm')
        .eq('sensors.location_id', space.location_id)
        .gte('local_date', from)
        .lt('local_date', today);
      if (response.error === null || !TABLE_NOT_FOUND_CODES.has(response.error.code)) {
        return response;
      }
      console.warn(`sensor_days: ${response.error.message}; planning without sensor days.`);
      return { data: [], error: null };
    },
    sensorDayRowSchema,
  );
  return bestSensorRainDays(rows);
}
