import {
  signInIdentityAnswerIn,
  signInIdentityDeletionRequest,
  type SignInIdentityDeletionRequest,
} from '@trellis/domain';

import type { RemovalCallAnswer } from './write';

export type SendCall = (
  request: SignInIdentityDeletionRequest,
) => PromiseLike<{ readonly status: number; readonly text: () => PromiseLike<string> }>;

const NO_ENGINE_ADDRESS = 'This build carries no engine address, so the sign-in cannot be deleted.';

export const NO_SESSION = 'There is no session to delete.';

export async function askToDeleteTheSignInIdentity(
  send: SendCall,
  engine: string | undefined,
  token: string | undefined,
): Promise<RemovalCallAnswer> {
  if (engine === undefined) return { error: { message: NO_ENGINE_ADDRESS } };
  if (token === undefined) return { error: { message: NO_SESSION } };
  const response = await send(signInIdentityDeletionRequest(engine, token));
  const answer = signInIdentityAnswerIn(response.status, await response.text());
  return answer.deleted ? { error: null } : { error: { message: answer.reason } };
}
