import type { CalendarDay } from '@trellis/domain';
import { send } from '@trellis/db/postgrest';

import { RAIN_QUANTITY } from '../read/sensors.js';
import type { EngineClient } from '../supabase.js';

export interface RainDayRow {
  readonly local_date: CalendarDay;
  readonly value: number;
  readonly coverage: number;
}

export async function writeRainDays(
  client: EngineClient,
  sensorId: string,
  days: readonly RainDayRow[],
): Promise<void> {
  if (days.length === 0) return;
  await send('sensor_days', () =>
    client.from('sensor_days').upsert(
      days.map((day) => ({ sensor_id: sensorId, quantity: RAIN_QUANTITY, ...day })),
      { onConflict: 'sensor_id,quantity,local_date' },
    ),
  );
}

export async function markHeard(
  client: EngineClient,
  sensorId: string,
  readingAt: Date,
): Promise<void> {
  const heardAt = readingAt.toISOString();
  await send('sensors', () =>
    client
      .from('sensors')
      .update({ last_heard_at: heardAt })
      .eq('id', sensorId)
      .or(`last_heard_at.is.null,last_heard_at.lt."${heardAt}"`),
  );
}
