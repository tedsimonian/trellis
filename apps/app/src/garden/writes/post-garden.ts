import type { NewGarden, NewSpace } from '@trellis/db/garden-write';
import { asJson } from '@trellis/db/postgrest';

import { supabase } from '../../backend/supabase';

import type { AddSpaceCall, CreateGardenCall } from './publish-garden';
import { WRITE_TIMEOUT_MS } from './write-timeout';

// `create_garden` and `add_space` are `SECURITY DEFINER` functions taking the profile from the
// session, because the signed-in Postgres role holds no INSERT on the tables a garden occupies.

export const postGarden: CreateGardenCall = async (garden: NewGarden) => {
  const response = await supabase
    .rpc('create_garden', { p_garden: asJson(garden) })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};

export const postSpace: AddSpaceCall = async (space: NewSpace) => {
  const response = await supabase
    .rpc('add_space', { p_space: asJson(space) })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
