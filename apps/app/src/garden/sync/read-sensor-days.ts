import { calendarDaySchema, type CalendarDay, type SensorRainDay } from '@trellis/domain';
import { z } from 'zod';

import { supabase } from '../../backend/supabase';
import { READ_TIMEOUT_MS } from '../../backend/timeouts';
import { rainDaysFrom } from '../../store/sensor-days';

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

export async function readSensorRainDays(
  spaceId: string,
  since: CalendarDay,
  today: CalendarDay,
): Promise<readonly SensorRainDay[] | null> {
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
  return error === null ? rainDaysFrom(data, place.movedOn) : null;
}
