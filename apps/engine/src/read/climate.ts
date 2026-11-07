import { climateCellKey, guardFrostDates, type GuardedClimate } from '@trellis/climate/pure';
import { climateCellFrom, STORED_CELL_COLUMNS, storedCellRowSchema } from '@trellis/db/garden-read';

import { readOne, type EngineClient } from '../supabase.js';

export async function readClimateCell(
  client: EngineClient,
  latitude: number,
  longitude: number,
): Promise<GuardedClimate> {
  const key = climateCellKey(latitude, longitude);
  const row = await readOne(
    'climate_cells',
    () => client.from('climate_cells').select(STORED_CELL_COLUMNS).eq('cell_key', key),
    storedCellRowSchema,
  );
  if (row === null) {
    throw new Error(
      `No climate cell for ${key}. Derive one with pnpm climate:derive and load it before this garden can be planned for.`,
    );
  }
  return guardFrostDates(climateCellFrom(row));
}
