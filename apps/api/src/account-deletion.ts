import type { IncomingMessage, ServerResponse } from 'node:http';

import type { ApiDependencies } from './dependencies.js';
import { answerJson, tokenIn } from './http.js';
import { deletePostHogPerson } from './posthog-person.js';
import { deleteAuthUser, deletedOrLiveAuthUser } from './session.js';

export function isAccountDeletion(method: string | undefined, pathname: string): boolean {
  return method === 'DELETE' && pathname === '/account';
}

/**
 * Deletes the caller's usage records, photos, rows and sign-in, in that order. Photos go before the
 * rows that say where they are stored. The sign-in goes last so a gardener whose deletion stops half
 * way can still sign in and ask again. It never opens an account for the caller, so a repeat request
 * leaves nothing behind.
 */
export async function deleteAccount(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const token = tokenIn(request.headers.authorization);
  const identity = token === null ? null : await deletedOrLiveAuthUser(deps.env, token);
  if (identity === null) {
    answerJson(response, 401, { error: 'Sign in to use this API.' });
    return;
  }
  await deletePostHogPerson(deps.env.posthog, identity.authUserId);
  await deleteStoredPhotos(deps, identity.authUserId);
  await deps.store.deleteAccount(identity.authUserId);
  await deleteAuthUser(deps.env, identity.authUserId);
  answerJson(response, 200, { deleted: true });
}

async function deleteStoredPhotos(deps: ApiDependencies, authUserId: string): Promise<void> {
  const personId = await deps.store.findPerson(authUserId);
  if (personId !== null) await deps.photos.removeEveryImage(personId);
}
