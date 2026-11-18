import type { NewGarden, NewSpace } from '@trellis/db/garden-write';
import { asJson } from '@trellis/db/postgrest';

import { supabase } from '../../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../../backend/timeouts';

import type { AddSpaceCall, CreateGardenCall } from './publish-garden';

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
