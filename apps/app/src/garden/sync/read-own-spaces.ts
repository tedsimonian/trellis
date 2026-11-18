import { supabase } from '../../backend/supabase';
import { READ_TIMEOUT_MS } from '../../backend/timeouts';

import type { ReadSpacesCall } from './link-space';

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
