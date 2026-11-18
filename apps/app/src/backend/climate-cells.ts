import { STORED_CELL_COLUMNS } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';

import type { ReadAnswer } from './replies';
import { reusableCell } from './stored-cell';
import { supabase } from './supabase';
import { READ_TIMEOUT_MS } from './timeouts';

const STORED_CELL_READ_TIMEOUT_MS = 3_000;

export async function readCell(cellKey: string): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('climate_cells')
    .select(STORED_CELL_COLUMNS)
    .eq('cell_key', cellKey)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

export async function readStoredCell(cellKey: string): Promise<ClimateCell | null> {
  try {
    const { data, error } = await supabase
      .rpc('read_climate_cell', { p_cell_key: cellKey })
      .select(STORED_CELL_COLUMNS)
      .abortSignal(AbortSignal.timeout(STORED_CELL_READ_TIMEOUT_MS));
    return error === null ? reusableCell(cellKey, data) : null;
  } catch {
    return null;
  }
}
