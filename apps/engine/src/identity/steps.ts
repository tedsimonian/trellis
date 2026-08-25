import { err, ok, type Result } from '@trellis/domain';
import { z } from 'zod';

import { createEngineClient, readOne, type EngineClient } from '../supabase.js';

import type { IdentityRemovalSteps } from './remove.js';

/**
 * The three calls `removeIdentity` makes, with no decision in any of them.
 *
 * Each one answers a `Result` rather than throwing, because none of these
 * failures is exceptional: a session that expired while a gardener was reading
 * the confirmation, a database that could not be reached, and a platform that
 * refused are all things the route has a sentence for. The coding standards put
 * `try`/`catch` at the I/O boundary and `Result` on the business answer, and
 * this file is where the one becomes the other, exactly as `answered()` in
 * `apps/app/src/removal/write.ts` does for the phone's own writes.
 */

/** What is said in the log when a client threw something that is not an error. */
export const UNKNOWN_REASON = 'The platform answered with something I do not recognise.';

/**
 * The status the platform answers when the identity is already gone.
 *
 * It is a deletion having already happened rather than a failure, so it is
 * reported as one: a gardener whose profile has gone and whose identity was
 * taken away by an earlier attempt has nothing left to press, and answering a
 * refusal would leave them on a card that can never succeed.
 */
const ALREADY_GONE = 404;

/**
 * Whether the platform is asked to keep a shadow of the record.
 *
 * False, and it is written out rather than left to the argument's own default,
 * because it is the whole claim this route makes. `component-confirm-destructive.html`
 * promises that the surface the thing was on is the receipt, and a soft-deleted
 * identity is a record that could be brought back.
 */
const SOFT_DELETE = false;

/** Only the column that answers the question, which is whether the row is there. */
const profileRowSchema = z.object({ id: z.uuid() });

/**
 * Reads whatever a thrown value had to say.
 *
 * @param thrown - What the client threw.
 * @returns A sentence for the log.
 */
export function reasonFor(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : UNKNOWN_REASON;
}

/**
 * Reads whose session a request carried.
 *
 * The token is put to the platform rather than decoded here. A signature this
 * service checked for itself would be one more place holding a claim about who
 * somebody is, and the platform that minted the session is the one thing that
 * can say whether it is still good.
 *
 * @param client - The database client.
 * @param token - The session the request carried.
 * @returns The identity's own id, or why none could be read.
 */
async function readCaller(client: EngineClient, token: string): Promise<Result<string, string>> {
  try {
    const answer = await client.auth.getUser(token);
    if (answer.error !== null) return err(answer.error.message);
    return ok(answer.data.user.id);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

/**
 * Asks whether the product database still holds a profile for an identity.
 *
 * A profile's id is its auth user's id and a check constraint says so, which is
 * `profile_id_is_the_auth_user` in `0008_profile_creation_and_agent_runs.sql`,
 * so this really is the same person and not a lookup that could go astray.
 *
 * @param client - The database client.
 * @param profileId - The identity's own id.
 * @returns Whether a row is still there, or why it could not be asked.
 */
async function accountIsStillHere(
  client: EngineClient,
  profileId: string,
): Promise<Result<boolean, string>> {
  try {
    const row = await readOne(
      'profiles',
      () => client.from('profiles').select('id').eq('id', profileId).limit(1),
      profileRowSchema,
    );
    return ok(row !== null);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

/**
 * Takes the identity away.
 *
 * @param client - The database client, holding the secret key.
 * @param profileId - The identity's own id.
 * @returns Nothing, or why it is still there.
 */
async function deleteIdentity(
  client: EngineClient,
  profileId: string,
): Promise<Result<void, string>> {
  try {
    const answer = await client.auth.admin.deleteUser(profileId, SOFT_DELETE);
    if (answer.error === null) return ok(undefined);
    return answer.error.status === ALREADY_GONE ? ok(undefined) : err(answer.error.message);
  } catch (thrown: unknown) {
    return err(reasonFor(thrown));
  }
}

/**
 * Binds the three calls to one client.
 *
 * The client is built when the route is asked rather than when this module is
 * loaded, so a deployment holding no credentials answers the request with a
 * refusal it can log instead of failing at import. That is the opposite of the
 * choice `handler.ts` makes for the scheduler, and for the reason that file
 * gives: a cron registered once fires for ever where nobody is looking, while
 * this route only ever runs because somebody pressed a control and is watching.
 *
 * @param client - The database client. Opened from the environment by default.
 * @returns The steps.
 */
export function identitySteps(client: EngineClient = createEngineClient()): IdentityRemovalSteps {
  return {
    readCaller: async (token: string) => readCaller(client, token),
    accountIsStillHere: async (profileId: string) => accountIsStillHere(client, profileId),
    deleteIdentity: async (profileId: string) => deleteIdentity(client, profileId),
  };
}
