import { supabase } from '../../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../../backend/timeouts';

import type { AddContainerCall } from './publish-container';

export const postContainer: AddContainerCall = async (container) => {
  const { garden_space_id: spaceId, ...columns } = container;
  const response = await supabase
    .rpc('add_container', { p_space: spaceId, p_container: columns })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
