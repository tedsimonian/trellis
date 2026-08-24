import { supabase } from '../supabase';

import type { AddContainerCall } from './publish-container';
import type { AddPlantingCall } from './publish-planting';
import type { ReadSpacesCall } from './space-identity';

/**
 * The two calls adding a plant makes, against the real database.
 *
 * `add_planting` is a `SECURITY DEFINER` function that takes the profile from
 * the session, because the signed-in role holds no INSERT privilege on
 * `plantings` at all. The phone therefore does not write a row; it hands over
 * one document and the function decides, checking in the same statement that
 * the space is the caller's own and that the container is in it.
 *
 * The read beside it needs no function of its own. The signed-in role already
 * holds SELECT on `garden_spaces`, `locations` and `containers`, and the read
 * policies scope every one of them to the gardener who owns it, so asking for
 * "my spaces" is a plain read that can only answer with the caller's own.
 */

/**
 * How long either call may take before it is abandoned.
 *
 * The same ten seconds the garden write and the town lookup are given, because
 * all three are one round trip to the same hosted service over the same phone
 * connection. It matters here for the reason it matters there: by the time this
 * runs the gardener is already back on their garden, so a request with no
 * ceiling would hold a socket and a promise open for as long as the app is
 * alive and nothing would ever notice.
 */
const WRITE_TIMEOUT_MS = 10_000;

/**
 * The columns the link reads, as PostgREST names them.
 *
 * `locations!inner` because a space with no place is a row the link cannot
 * recognise anyway, and the containers come back as the embedded array the
 * space owns. Nothing here is a column the read policies do not already allow.
 */
const HELD_SPACE_COLUMNS =
  'id,name,exposure,placement,locations!inner(id,climate_cell_key),containers(id,kind,label)';

/**
 * Hands one planting to `add_planting`.
 *
 * The parameter name is the function's own, so the call is checked by Postgres
 * rather than by argument order.
 *
 * The answer is carried back rather than thrown away: it is the identity the
 * function minted for the row, which is what a count changed on that plant
 * afterwards is written by.
 *
 * @param planting - The planting, as the document the function takes.
 * @returns Whatever Supabase said about it.
 */
export const postPlanting: AddPlantingCall = async (planting) => {
  const response = await supabase
    .rpc('add_planting', { p_planting: planting })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  // The client carries no generated database types yet, so what it hands back is
  // untyped. Read it as unknown and let `plantingIdentityFrom` parse it, rather
  // than declaring a shape nothing checks; the garden write's own answer is
  // taken the same way.
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};

/**
 * Hands one container to `add_container`.
 *
 * The same shape `postPlanting` has, against a function of the same shape: the
 * space is named as a parameter and everything about the container travels as
 * one document, so the columns a container is written from have one mapping
 * rather than two. The answer is carried back because it is the identity the
 * ledger records, and a container the account named that this handset never
 * wrote down is a container no plant can ever be added to.
 *
 * @param container - The container, as the document the function takes.
 * @returns Whatever Supabase said about it.
 */
export const postContainer: AddContainerCall = async (container) => {
  const { garden_space_id: spaceId, ...columns } = container;
  const response = await supabase
    .rpc('add_container', { p_space: spaceId, p_container: columns })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  // Untyped for the reason `postPlanting` says: the client carries no generated
  // database types yet, so the answer is read as unknown and parsed.
  const minted: unknown = response.data;
  return { data: minted, error: response.error };
};

/**
 * Asks for the spaces this gardener owns.
 *
 * Archived spaces are left out, because `add_planting` refuses one: a space the
 * gardener has put behind them is not a place a plant can go into, so naming
 * one here could only produce a write the database would then turn down.
 *
 * @returns The rows, untyped, which `heldSpacesFrom` parses.
 */
export const readOwnSpaces: ReadSpacesCall = async () => {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select(HELD_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { data, error };
};
