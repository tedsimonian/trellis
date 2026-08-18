import type { NewGarden } from '@trellis/db/garden';

import { supabase } from '../supabase';

import type { CreateGardenCall } from './publish';

/**
 * The one call the garden write makes, against the real database.
 *
 * `create_garden` is a `SECURITY DEFINER` function that takes the profile from
 * the session, because the signed-in role holds no INSERT privilege on any of
 * the five tables a garden occupies. The phone therefore does not write rows;
 * it hands over one document and the function decides.
 *
 * What it answers with is carried back rather than discarded, which is the whole
 * of what a later write needs: the identities Postgres minted for the space and
 * for each container in it. Discarding them is why a plant added after setting
 * up could never reach the database. See `0019_garden_identities.sql`.
 */

/**
 * How long the write may take before it is abandoned.
 *
 * The same ten seconds this flow already gives its town lookup and its
 * forecast, because all three are one round trip to a hosted service over the
 * same phone connection. It matters here for a different reason, though: by the
 * time this runs the gardener is already looking at their first day, so a
 * request with no ceiling would hold a socket and a promise open for as long as
 * the app is alive and nothing would ever notice.
 */
const WRITE_TIMEOUT_MS = 10_000;

/**
 * Hands one garden to `create_garden`.
 *
 * The parameter name is the function's own, so the call is checked by Postgres
 * rather than by argument order.
 *
 * @param garden - The garden, as the document the function takes.
 * @returns Whatever Supabase said about it.
 */
export const postGarden: CreateGardenCall = async (garden: NewGarden) => {
  const response = await supabase
    .rpc('create_garden', { p_garden: garden })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  // The client carries no generated database types yet, so what it hands back is
  // untyped. Read it as unknown and let `mintedFrom` parse it, rather than
  // declaring a shape nothing checks. Slice 5 generates the types and this
  // becomes an ordinary document.
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
