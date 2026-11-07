import { asJson } from '@trellis/db/postgrest';
import { supabase } from '../../backend/supabase';

import type { AddContainerCall } from './publish-container';
import type { AddPlantingCall } from './publish-planting';
import { WRITE_TIMEOUT_MS } from './write-timeout';

// The signed-in role holds no INSERT on `plantings`: `add_planting` is a SECURITY DEFINER
// function that takes the profile from the session.
export const postPlanting: AddPlantingCall = async (planting) => {
  const response = await supabase
    .rpc('add_planting', { p_planting: asJson(planting) })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};

export const postContainer: AddContainerCall = async (container) => {
  const { garden_space_id: spaceId, ...columns } = container;
  const response = await supabase
    .rpc('add_container', { p_space: spaceId, p_container: columns })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
