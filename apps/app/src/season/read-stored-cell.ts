import { STORED_CELL_COLUMNS } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';

import { supabase } from '../backend/supabase';

import { reusableCell } from './stored-cell-reuse';

const STORED_CELL_READ_TIMEOUT_MS = 3_000;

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
