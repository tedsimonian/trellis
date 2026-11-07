import { supabase } from '../backend/supabase';

import type { ReadSpacesCall } from './writes/space-identity';

const READ_TIMEOUT_MS = 10_000;

// `locations!inner` is PostgREST's inner join on an embedded table, so a space with no
// place does not come back at all.
const STORED_SPACE_COLUMNS =
  'id,device_id,name,exposure,placement,locations!inner(id,climate_cell_key),containers(id,device_id,kind,label),plantings(id,container_id,device_id)';

export const readOwnSpaces: ReadSpacesCall = async () => {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select(STORED_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error };
};
