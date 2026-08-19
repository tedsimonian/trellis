import type { SpacePurpose } from '@trellis/domain';

import { supabase } from '../supabase';

import type { SetPlantingCountCall, SetSpacePurposeCall } from './publish-edit';

/**
 * The two calls a changed answer makes, against the real database.
 *
 * Both are `SECURITY DEFINER` functions that take the profile from the session,
 * because the signed-in role holds no UPDATE privilege on `garden_spaces` or on
 * `plantings` at all. The phone therefore does not write a row; it names one and
 * the function decides, checking in the same statement that the row is the
 * caller's own and that the bed is one they are still keeping.
 *
 * Neither takes a document, unlike the writes that add a row. Each carries one
 * column and the identity of the row it belongs to, so there is nothing here
 * that a builder in `@trellis/db/garden` already describes and nothing that
 * could drift from it; see `0022_changing_a_bed_and_its_plants.sql`.
 */

/**
 * How long either call may take before it is abandoned.
 *
 * The same ten seconds the garden write, the plant write and the town lookup are
 * given, because all of them are one round trip to the same hosted service over
 * the same phone connection. It matters here for the reason it matters there: by
 * the time this runs the gardener is already back on their garden, so a request
 * with no ceiling would hold a socket and a promise open for as long as the app
 * is alive and nothing would ever notice.
 */
const WRITE_TIMEOUT_MS = 10_000;

/**
 * Tells the account what one bed is for.
 *
 * The parameter names are the function's own, so the call is checked by Postgres
 * rather than by argument order.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param purpose - The answer that stands.
 * @returns Whatever Supabase said about it.
 */
export const postSpacePurpose: SetSpacePurposeCall = async (
  spaceId: string,
  purpose: SpacePurpose,
) => {
  const { error } = await supabase
    .rpc('set_space_purpose', { p_space: spaceId, p_purpose: purpose })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how many plants one group holds.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param count - The count that stands.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingCount: SetPlantingCountCall = async (
  plantingId: string,
  count: number,
) => {
  const { error } = await supabase
    .rpc('set_planting_quantity', { p_planting: plantingId, p_quantity: count })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};
