import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { z } from 'zod';

import { supabase } from '../../backend/supabase';
import { rainDaysFrom } from '../../store/sensor-days';

const READ_TIMEOUT_MS = 10_000;

const spaceLocationRowSchema = z.object({ location_id: z.string().min(1) });

export async function readSpaceLocation(spaceId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select('location_id')
    .eq('id', spaceId)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS))
    .maybeSingle();
  if (error !== null) return null;
  const parsed = spaceLocationRowSchema.safeParse(data);
  return parsed.success ? parsed.data.location_id : null;
}

export async function readSensorRainDays(
  spaceId: string,
  since: CalendarDay,
  today: CalendarDay,
): Promise<readonly SensorRainDay[] | null> {
  const locationId = await readSpaceLocation(spaceId);
  if (locationId === null) return null;
  const { data, error } = await supabase
    .from('sensor_days')
    .select('local_date,value,coverage,sensors!inner(location_id)')
    .eq('quantity', 'rain_mm')
    .eq('sensors.location_id', locationId)
    .gte('local_date', since)
    .lt('local_date', today)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return error === null ? rainDaysFrom(data) : null;
}
