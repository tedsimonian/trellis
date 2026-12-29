import {
  archiveSourceNote,
  type ArchiveRequest,
  climateCellKey,
  climateNormalWindow,
  deriveClimateCell,
  fetchArchive,
  guardFrostDates,
} from '@trellis/climate/pure';
import type { TrellisEnv } from '@trellis/config';
import { climateCellFrom, STORED_CELL_COLUMNS, storedCellRowSchema } from '@trellis/db/garden-read';
import { climateCellColumns, type ClimateCellColumns } from '@trellis/db/garden-write';
import { type ColumnValues, send } from '@trellis/db/postgrest';
import type { ClimateCell } from '@trellis/domain';
import type { GardenPlace, PlaceClimate } from '@trellis/journal-tasks';

import { type EngineClient, readOne } from '../supabase.js';

export interface ClimateRequest {
  readonly client: EngineClient;
  readonly settings: TrellisEnv;
  readonly place: GardenPlace;
  readonly at: Date;
}

async function readStoredCell({ client, place }: ClimateRequest): Promise<ClimateCell | null> {
  const key = climateCellKey(place.latitude, place.longitude);
  const row = await readOne(
    'climate_cells',
    () => client.from('climate_cells').select(STORED_CELL_COLUMNS).eq('cell_key', key),
    storedCellRowSchema,
  );
  return row === null ? null : climateCellFrom(row);
}

async function deriveCell({ settings, place, at }: ClimateRequest): Promise<ClimateCell> {
  const request: ArchiveRequest = {
    host: settings.TRELLIS_ARCHIVE_HOST,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone,
    ...climateNormalWindow(at),
    timeoutMs: settings.TRELLIS_REQUEST_TIMEOUT_MS,
  };
  return deriveClimateCell({
    latitude: place.latitude,
    longitude: place.longitude,
    days: await fetchArchive(request),
    sourceNote: archiveSourceNote(request),
    computedAt: at.toISOString(),
  });
}

/** Stores a derived cell as it was derived, and leaves one another run stored first as it is. */
async function storeCell(client: EngineClient, cell: ClimateCell): Promise<void> {
  await send('climate_cells', () =>
    client
      .from('climate_cells')
      .upsert(climateCellColumns(cell) as ColumnValues<ClimateCellColumns>, {
        onConflict: 'cell_key',
        ignoreDuplicates: true,
      }),
  );
}

async function deriveAndStore(request: ClimateRequest): Promise<ClimateCell> {
  const derived = await deriveCell(request);
  await storeCell(request.client, derived);
  return derived;
}

/**
 * Reads this place's climate, deriving it from the weather archive the first time anyone gardens
 * there. Only the cell as derived is stored; the frost dates are guarded on every read.
 */
export async function placeClimateFor(request: ClimateRequest): Promise<PlaceClimate> {
  const stored = (await readStoredCell(request)) ?? (await deriveAndStore(request));
  return { stored, guarded: guardFrostDates(stored).cell };
}
