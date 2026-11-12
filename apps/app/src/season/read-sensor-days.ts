import type { CalendarDay, SensorRainDay } from '@trellis/domain';

import { supabase } from '../backend/supabase';

import { rainDaysFrom } from './sensor-days';

const READ_TIMEOUT_MS = 10_000;

export async function readSensorRainDays(
  since: CalendarDay,
): Promise<readonly SensorRainDay[] | null> {
  const { data, error } = await supabase
    .from('sensor_days')
    .select('local_date,value,coverage')
    .eq('quantity', 'rain_mm')
    .gte('local_date', since)
    .order('local_date')
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return error === null ? rainDaysFrom(data) : null;
}
