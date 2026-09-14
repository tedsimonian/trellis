import {
  identityAnswerIn,
  identityDeletionRequest,
  type IdentityDeletionRequest,
} from '@trellis/domain';

import type { RemovalCallAnswer } from './write';

export type SendCall = (
  request: IdentityDeletionRequest,
) => PromiseLike<{ readonly status: number; readonly text: () => PromiseLike<string> }>;

// An `EXPO_PUBLIC_` value reaches a handset only through a build or an update that read it from its EAS environment, so a build made before the value existed carries none at all.
const NO_ENGINE_ADDRESS = 'This build carries no engine address, so the sign-in cannot be deleted.';

export const NO_SESSION = 'There is no session to delete.';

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
