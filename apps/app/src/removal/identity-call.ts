import {
  identityAnswerIn,
  identityDeletionRequest,
  type IdentityDeletionRequest,
} from '@trellis/domain';

import type { RemovalCallAnswer } from './write';

/**
 * The one call this app makes to the engine, and the three answers it can come
 * back with.
 *
 * It is a module of its own rather than a function inside `post-removal.ts`
 * because two of those answers are decisions rather than wiring, and until
 * 3 September 2026 neither of them could be driven by a test at all:
 * `post-removal.ts` reaches for the manifest, the Supabase client and Play
 * Services at import, so nothing outside Metro can load it, and the branch a
 * gardener actually met was the one branch nothing anywhere exercised. That is
 * the same decisions-and-wiring split `profile.ts` and `sign-out.ts` already
 * keep, made here for the same reason and after it cost something.
 *
 * **A build with no engine address is a real answer and not an oversight.**
 * `EXPO_PUBLIC_ENGINE_URL` is optional in `env-contract.ts`, because it cannot
 * exist until the engine is deployed, and a value only reaches a handset through
 * a build or an update that reads its EAS environment. So a build made before
 * that value was recorded carries no address at all, and this call can say so
 * without leaving the phone. It is the failure the captain met on 3 September
 * 2026; see `write.ts` for what the act does with it.
 */

/** What one attempt at the call answered, and how it is sent. */
export type SendCall = (
  request: IdentityDeletionRequest,
) => PromiseLike<{ readonly status: number; readonly text: () => PromiseLike<string> }>;

/**
 * What is said where this build was made with no engine address.
 *
 * The gardener never reads it. It goes to `apps/app/src/log.ts`, which is the
 * only record of why a sign-in is still standing, and it names the build rather
 * than the network because those are two different things to go and do.
 */
export const NO_ENGINE_ADDRESS =
  'This build carries no engine address, so the sign-in cannot be deleted.';

/** What is said where there is no session to delete anything with. */
export const NO_SESSION = 'There is no session to delete.';

/**
 * Asks the engine to take the gardener's sign-in identity away.
 *
 * @param send - How to send it.
 * @param engine - Where the engine answers, or undefined where this build
 *        carries no address.
 * @param token - The session to ask with, or undefined where there is none.
 * @returns Nothing where the identity has gone, and the reason where it has not.
 */
export async function askToDeleteTheIdentity(
  send: SendCall,
  engine: string | undefined,
  token: string | undefined,
): Promise<RemovalCallAnswer> {
  if (engine === undefined) return { error: { message: NO_ENGINE_ADDRESS } };
  if (token === undefined) return { error: { message: NO_SESSION } };
  const response = await send(identityDeletionRequest(engine, token));
  const answer = identityAnswerIn(response.status, await response.text());
  return answer.deleted ? { error: null } : { error: { message: answer.reason } };
}
