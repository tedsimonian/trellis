import type { NewGarden, NewSpace } from '@trellis/db/garden';

import { supabase } from '../supabase';

import type { AddSpaceCall, CreateGardenCall } from './publish';

/**
 * The two calls the garden write makes, against the real database.
 *
 * Both are `SECURITY DEFINER` functions that take the profile from the session,
 * because the signed-in role holds no INSERT privilege on any of the five
 * tables a garden occupies. The phone therefore does not write rows; it hands
 * over one document and the function decides.
 *
 * `create_garden` writes a place and everything standing in it, which is what a
 * gardener who has no garden needs. `add_space` writes a bed into a place the
 * account already holds, which is what everyone else needs: calling
 * `create_garden` again mints a second `locations` row for something the
 * product treats as one account fact. See `0021_add_space.sql`.
 *
 * What either answers with is carried back rather than discarded, which is the
 * whole of what a later write needs: the identities Postgres minted for the
 * space, its place and each container in it. Discarding them is why a plant
 * added after setting up could never reach the database. See
 * `0019_garden_identities.sql`.
 */

/**
 * How long either write may take before it is abandoned.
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

/**
 * Hands one bed to `add_space`.
 *
 * The parameter name is the function's own, so the call is checked by Postgres
 * rather than by argument order.
 *
 * @param space - The bed, as the document the function takes.
 * @returns Whatever Supabase said about it.
 */
export const postSpace: AddSpaceCall = async (space: NewSpace) => {
  const response = await supabase
    .rpc('add_space', { p_space: space })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  // Untyped for the reason the garden write's answer is untyped; see above.
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};
