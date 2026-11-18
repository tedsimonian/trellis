import { asJson } from '@trellis/db/postgrest';
import { supabase } from '../../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../../backend/timeouts';

import type { AddPlantingCall } from './publish-planting';

export const postPlanting: AddPlantingCall = async (planting) => {
  const response = await supabase
    .rpc('add_planting', { p_planting: asJson(planting) })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
