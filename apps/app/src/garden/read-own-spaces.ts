import { supabase } from '../backend/supabase';

import type { ReadSpacesCall } from './writes/space-account-ids';

const READ_TIMEOUT_MS = 10_000;

const STORED_SPACE_COLUMNS =
  'id,device_id,name,exposure,placement,locations!inner(id,climate_cell_key),containers(id,device_id,kind,label),plantings(id,container_id,device_id)';

/**
 * Reads the gardener's spaces that are not archived. A space with no place does not come back at
 * all, because `locations!inner` is PostgREST's inner join on the embedded table.
 */
export const readOwnSpaces: ReadSpacesCall = async () => {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select(STORED_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error };
};
